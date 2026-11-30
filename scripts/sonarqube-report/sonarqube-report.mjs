// 从 SonarQube Cloud 读取项目质量数据，并安全写入本地 JSON 报告。
import { readFile, mkdir, writeFile, rename, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

const METRICS = [
  "security_rating",
  "reliability_rating",
  "sqale_rating",
  "software_quality_security_issues",
  "software_quality_reliability_issues",
  "software_quality_maintainability_issues",
  "security_hotspots_reviewed",
  "security_review_rating",
  "coverage",
  "duplicated_lines_density",
  "duplicated_lines",
  "duplicated_blocks",
  "duplicated_files",
];
const HOSTS = { EU: "https://sonarcloud.io", US: "https://sonarqube.us" };

// 从当前目录向上查找项目绑定，适配子文件夹中的 npm 命令。
export async function findProject(start) {
  const dir = resolve(start);
  try {
    const binding = JSON.parse(
      await readFile(join(dir, ".sonarlint/connectedMode.json"), "utf8"),
    );
    return { root: dir, binding };
  } catch (error) {
    if (error.code !== "ENOENT")
      throw new Error(`读取项目绑定失败：${error.message}`);
  }
  const parent = dirname(dir);
  if (parent === dir)
    throw new Error("未找到项目的 .sonarlint/connectedMode.json。");
  return findProject(parent);
}

// 将凭据保留在内存中，只向已知的 SonarQube Cloud 地址发送。
function makeClient(base, token, fetcher) {
  return async (path, params = {}) => {
    const url = new URL(path, base);
    for (const [key, value] of Object.entries(params))
      url.searchParams.set(key, String(value));
    let response;
    try {
      response = await fetcher(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(30000),
        redirect: "error",
      });
    } catch {
      throw new Error(`${path} 连接失败，请检查网络。`);
    }
    if (!response.ok)
      throw new Error(`${path} 获取失败（HTTP ${response.status}）。`);
    try {
      return await response.json();
    } catch {
      throw new Error(`${path} 返回了无效 JSON。`);
    }
  };
}

// 读取所有分页；遇到缺页或服务端限制时中止，避免生成不完整报告。
async function getPages(client, path, params, property) {
  let page = 1;
  const items = [];
  while (true) {
    const data = await client(path, { ...params, p: page, ps: 500 });
    const batch = data[property];
    const total = data.paging?.total ?? data.total;
    if (!Array.isArray(batch) || !Number.isInteger(total) || total < 0)
      throw new Error(`${path} 的分页数据无效。`);
    if (total > 10000)
      throw new Error(`${path} 结果超过分页限制，无法保证报告完整。`);
    items.push(...batch);
    if (items.length === total) return items;
    if (!batch.length || items.length > total)
      throw new Error(`${path} 的分页数据不完整或已变化。`);
    page += 1;
  }
}

// 按质量影响归类；一条问题可同时属于多个类别。
function classifyIssues(issues) {
  const groups = { security: [], reliability: [], maintainability: [] };
  const types = {
    VULNERABILITY: "security",
    BUG: "reliability",
    CODE_SMELL: "maintainability",
  };
  const uncategorized = [];
  for (const issue of issues) {
    const categories = new Set(
      (issue.impacts ?? [])
        .map((item) => String(item.softwareQuality ?? "").toLowerCase())
        .filter((key) => Object.hasOwn(groups, key)),
    );
    if (!categories.size && types[issue.type])
      categories.add(types[issue.type]);
    if (!categories.size) uncategorized.push(issue);
    for (const category of categories) groups[category].push(issue);
  }
  if (uncategorized.length) groups.other = uncategorized;
  return Object.fromEntries(
    Object.entries(groups).filter(([, values]) => values.length),
  );
}

// 在成功获取全部数据后写临时文件，再原子替换原报告。
async function saveReport(root, report) {
  const dir = join(root, ".sonarqube-report");
  const temporary = join(dir, `.report-${randomUUID()}.tmp`);
  try {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await writeFile(temporary, `${JSON.stringify(report, null, 2)}\n`, {
      mode: 0o600,
      flag: "wx",
    });
    await rename(temporary, join(dir, "report.json"));
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw new Error(`写入报告失败：${error.message}`);
  }
}

// 顺序读取重复详情，避免对 Cloud 同时发出大量请求。
async function getDuplications(client, files) {
  const duplications = [];
  await files.reduce(async (previous, file) => {
    await previous;
    if (!Array.isArray(file.measures))
      throw new Error("重复代码文件指标响应无效。");
    if (
      !file.measures.some(
        (entry) =>
          entry.metric === "duplicated_lines" && Number(entry.value) > 0,
      )
    )
      return;
    const detail = await client("/api/duplications/show", { key: file.key });
    if (!Array.isArray(detail.duplications) || !detail.files)
      throw new Error("重复代码详情响应无效。");
    duplications.push({
      component: file.key,
      path: file.path ?? null,
      ...detail,
    });
  }, Promise.resolve());
  return duplications;
}

// 验证连接参数并创建只访问指定 Cloud 区域的客户端。
function createProjectClient(binding, token, fetcher) {
  const { projectKey, region } = binding;
  if (
    typeof projectKey !== "string" ||
    !projectKey.trim() ||
    !Object.hasOwn(HOSTS, region)
  )
    throw new Error("项目绑定缺少有效的 projectKey 或 region（EU/US）。");
  if (!token?.trim()) throw new Error("未找到 SonarQube Token。");
  return makeClient(HOSTS[region], token.trim(), fetcher);
}

// 拉取概览、待处理问题、安全热点和逐文件重复代码详情。
export async function generateReport({
  root,
  binding,
  token,
  fetcher = fetch,
}) {
  const { projectKey, region } = binding;
  const client = createProjectClient(binding, token, fetcher);
  if ((await client("/api/authentication/validate")).valid !== true)
    throw new Error("连接失败：Token 无效。");
  const analyses = await client("/api/project_analyses/search", {
    project: projectKey,
    ps: 1,
  });
  const analysis = analyses.analyses?.[0];
  if (!analysis?.key) throw new Error("未找到已完成的项目分析，无法生成报告。");
  const metricsData = await client("/api/measures/component", {
    component: projectKey,
    metricKeys: METRICS.join(","),
  });
  if (!Array.isArray(metricsData.component?.measures))
    throw new Error("项目指标响应无效。");
  const metrics = Object.fromEntries(
    metricsData.component.measures.map(({ metric, value }) => [metric, value]),
  );
  const metric = (name) => metrics[name] ?? null;
  const gateData = await client("/api/qualitygates/project_status", {
    projectKey,
  });
  if (!gateData.projectStatus) throw new Error("质量门禁响应无效。");
  const issues = await getPages(
    client,
    "/api/issues/search",
    { componentKeys: projectKey, issueStatuses: "OPEN,CONFIRMED" },
    "issues",
  );
  const hotspots = await getPages(
    client,
    "/api/hotspots/search",
    { projectKey, status: "TO_REVIEW" },
    "hotspots",
  );
  const files = await getPages(
    client,
    "/api/measures/component_tree",
    {
      component: projectKey,
      metricKeys: "duplicated_lines",
      strategy: "leaves",
    },
    "components",
  );
  const duplications = await getDuplications(client, files);
  const after = await client("/api/project_analyses/search", {
    project: projectKey,
    ps: 1,
  });
  if (after.analyses?.[0]?.key !== analysis.key)
    throw new Error("抓取期间项目分析发生变化，请重试。");
  const findings = classifyIssues(issues);
  if (hotspots.length) findings.hotspots = hotspots;
  if (duplications.length) findings.duplications = duplications;
  const report = {
    project: {
      key: projectKey,
      organization: binding.sonarCloudOrganization ?? null,
      region,
    },
    fetchedAt: new Date().toISOString(),
    analysis: {
      key: analysis.key,
      date: analysis.date ?? null,
      revision: analysis.revision ?? null,
      revisionVerified: false,
    },
    summary: {
      security: {
        rating: metric("security_rating"),
        issues: metric("software_quality_security_issues"),
      },
      reliability: {
        rating: metric("reliability_rating"),
        issues: metric("software_quality_reliability_issues"),
      },
      maintainability: {
        rating: metric("sqale_rating"),
        issues: metric("software_quality_maintainability_issues"),
      },
      hotspots: {
        reviewed: metric("security_hotspots_reviewed"),
        rating: metric("security_review_rating"),
      },
      coverage: { percent: metric("coverage") },
      duplications: {
        density: metric("duplicated_lines_density"),
        lines: metric("duplicated_lines"),
        blocks: metric("duplicated_blocks"),
        files: metric("duplicated_files"),
      },
      qualityGate: gateData.projectStatus,
    },
    findings,
    notes: [
      "评分和问题数保留 Cloud 原始指标；空值表示未提供数据。",
      "分析版本尚未与 GitHub 最新提交核对。",
      "问题详情仅包含开放及已确认状态；安全热点仅包含待审核状态。",
      "重复代码按文件列出，同一重复组可能出现多次。",
    ],
  };
  await saveReport(root, report);
  return report;
}

// 供 npm 命令调用；区分连接、获取和写入错误并返回非零状态。
async function main() {
  const { root, binding } = await findProject(process.cwd());
  const tokenPath = resolve(homedir(), ".config/sonar-qube/token");
  const token =
    process.env.SONAR_TOKEN ??
    (await readFile(tokenPath, "utf8").catch(() => ""));
  console.log(`正在获取项目 ${binding.projectKey ?? "未知"} 的 Cloud 报告……`);
  const report = await generateReport({ root, binding, token });
  console.log(`报告已写入：${join(root, ".sonarqube-report/report.json")}`);
  console.log(
    `分析时间：${report.analysis.date ?? "未知"}；提交：${report.analysis.revision ?? "未知"}（尚未核对是否最新）`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    await main();
  } catch (error) {
    console.error(`SonarQube 报告失败：${error.message}`);
    process.exitCode = 1;
  }
}
