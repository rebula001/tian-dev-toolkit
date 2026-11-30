import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateReport } from "./sonarqube-report.mjs";

// 模拟 Cloud 接口，验证分类、重复详情以及失败时旧报告不被覆盖。
function fakeFetch(fail = false) {
  return async (url) => {
    const path = url.pathname;
    if (fail && path === "/api/duplications/show")
      return { ok: false, status: 503 };
    const responses = {
      "/api/authentication/validate": { valid: true },
      "/api/project_analyses/search": {
        analyses: [{ key: "analysis", date: "2026-01-01", revision: "abc" }],
      },
      "/api/measures/component": {
        component: {
          measures: [
            { metric: "software_quality_reliability_issues", value: "1" },
            { metric: "duplicated_lines_density", value: "0.4" },
          ],
        },
      },
      "/api/qualitygates/project_status": { projectStatus: { status: "OK" } },
      "/api/issues/search": {
        paging: { total: 1 },
        issues: [{ key: "one", impacts: [{ softwareQuality: "RELIABILITY" }] }],
      },
      "/api/hotspots/search": { paging: { total: 0 }, hotspots: [] },
      "/api/measures/component_tree": {
        paging: { total: 1 },
        components: [
          {
            key: "file",
            path: "a.ts",
            measures: [{ metric: "duplicated_lines", value: "5" }],
          },
        ],
      },
      "/api/duplications/show": {
        duplications: [{ blocks: [{ from: 1, size: 5, _ref: "1" }] }],
        files: { 1: { key: "file" } },
      },
    };
    assert.ok(responses[path], `Unexpected endpoint ${path}`);
    return { ok: true, json: async () => responses[path] };
  };
}
test("输出分组及重复位置，获取失败时保留旧报告", async () => {
  const root = await mkdtemp(join(tmpdir(), "sonar-report-test-"));
  try {
    const args = {
      root,
      binding: { projectKey: "example", region: "EU" },
      token: "mock",
      fetcher: fakeFetch(),
    };
    const report = await generateReport(args);
    assert.equal(report.findings.reliability.length, 1);
    assert.equal(
      report.findings.duplications[0].duplications[0].blocks[0].from,
      1,
    );
    assert.equal(report.summary.coverage.percent, null);
    assert.equal(report.analysis.revisionVerified, false);
    const file = join(root, ".sonarqube-report/report.json");
    const before = await readFile(file, "utf8");
    await assert.rejects(
      generateReport({ ...args, fetcher: fakeFetch(true) }),
      /HTTP 503/,
    );
    assert.equal(await readFile(file, "utf8"), before);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
