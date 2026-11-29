import type { DockerfileFinding } from "@/lib/types";

const SECRET_KEY_PATTERN = /\b(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|API_KEY|ACCESS_KEY|PRIVATE_KEY)\b/i;

interface RuleContext {
  instruction: string;
  argument: string;
  raw: string;
  line: number;
}

type Rule = (context: RuleContext) => DockerfileFinding | null;

function finding(
  id: string,
  severity: DockerfileFinding["severity"],
  title: string,
  context: RuleContext,
  explanation: string,
  recommendation: string,
): DockerfileFinding {
  return {
    id,
    severity,
    title,
    line: context.line,
    instruction: context.instruction,
    explanation,
    recommendation,
  };
}

const rules: Rule[] = [
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "USER" || !/^root\b/i.test(argument)) return null;
    return finding(
      "DF002",
      "HIGH",
      "Container explicitly runs as root",
      { instruction, argument, raw, line },
      "The Dockerfile sets USER root, so processes run with full container privileges.",
      "Create a dedicated unprivileged user and add a USER instruction before CMD or ENTRYPOINT.",
    );
  },
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "FROM") return null;
    const image = argument.split(/\s+AS\s+/i)[0].trim();
    const pinned = image.includes("@sha256:") || (image.includes(":") && !image.endsWith(":latest"));
    if (pinned || image === "scratch") return null;
    return finding(
      "DF001",
      "MEDIUM",
      baseImageTitle(image),
      { instruction, argument, raw, line },
      "An unpinned or :latest base image can change between builds, making scans hard to reproduce.",
      "Use an explicitly versioned or digest-pinned base image to improve reproducibility.",
    );
  },
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "ENV" && instruction !== "ARG") return null;
    const key = argument.split("=")[0].trim();
    if (!SECRET_KEY_PATTERN.test(key)) return null;
    return finding(
      "DF004",
      "HIGH",
      "Potentially sensitive configuration declaration",
      { instruction, argument, raw, line },
      `A ${instruction} declaration uses a key name commonly associated with credentials. The value is deliberately not shown.`,
      "Do not store secrets in Dockerfiles. Use build secrets or runtime secret injection instead.",
    );
  },
  ({ instruction, raw, line }) => {
    if (instruction !== "ADD") return null;
    return finding(
      "DF003",
      "LOW",
      "ADD used where COPY may be preferable",
      { instruction, argument: "", raw, line },
      "ADD supports archive extraction and remote URLs, which can make builds less predictable.",
      "Use COPY for local files unless archive extraction is explicitly required.",
    );
  },
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "RUN" || !/chmod\s+(?:-R\s+)?777\b/i.test(argument)) return null;
    return finding(
      "DF006",
      "HIGH",
      "World-writable permissions requested",
      { instruction, argument, raw, line },
      "chmod 777 allows any user in the container to read, write and execute the target.",
      "Grant the narrowest permissions required, for example chmod 750 with an explicit owner and group.",
    );
  },
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "RUN" || !/\b(?:apt-get|apt|apk|yum|dnf)\s+install\b/i.test(argument)) return null;
    const cleanup = /\brm\s+-rf\b|\/var\/lib\/apt\/lists|\/var\/cache\/apk|\/var\/cache\/yum/i.test(argument);
    if (cleanup) return null;
    return finding(
      "DF008",
      "LOW",
      "Package installation without visible cache cleanup",
      { instruction, argument, raw, line },
      "Installing packages without removing package-manager caches can increase image size.",
      "Remove package caches in the same RUN layer where packages are installed.",
    );
  },
  ({ instruction, argument, raw, line }) => {
    if (instruction !== "RUN" || !/\bcurl\b[^|]*\|\s*(?:sh|bash)\b/i.test(argument)) return null;
    return finding(
      "DF009",
      "HIGH",
      "Remote script piped directly into a shell",
      { instruction, argument, raw, line },
      "Piping a downloaded script into a shell executes untrusted remote content during the build.",
      "Download, verify and review the script before executing it, or install a signed package instead.",
    );
  },
];

function baseImageTitle(image: string): string {
  return image.startsWith("scratch")
    ? "Base image is scratch without an explicit runtime"
    : `Base image uses ${image}`;
}

export function analyzeDockerfile(content: string): DockerfileFinding[] {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const findings: DockerfileFinding[] = [];
  const instructions: Array<{ instruction: string; line: number }> = [];

  lines.forEach((raw, index) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const match = trimmed.match(/^([A-Za-z]+)\s*([\s\S]*)$/);
    if (!match) return;

    const instruction = match[1].toUpperCase();
    const argument = match[2].trim();
    instructions.push({ instruction, line: index + 1 });
    const context: RuleContext = { instruction, argument, raw, line: index + 1 };

    for (const rule of rules) {
      const result = rule(context);
      if (result) findings.push(result);
    }
  });

  const hasFrom = instructions.some((item) => item.instruction === "FROM");
  if (!hasFrom) {
    findings.push({
      id: "DF000",
      severity: "HIGH",
      title: "No FROM instruction found",
      line: 1,
      instruction: "FILE",
      explanation: "A Dockerfile without FROM cannot produce a valid container image.",
      recommendation: "Start the Dockerfile with a trusted, explicitly versioned base image.",
    });
  }

  if (!instructions.some((item) => item.instruction === "USER")) {
    findings.push({
      id: "DF005",
      severity: "HIGH",
      title: "Container likely runs as root because USER is missing",
      line: 0,
      instruction: "MISSING",
      explanation:
        "Without a USER instruction, the container typically runs as root, increasing the impact of a process compromise.",
      recommendation:
        "Create a dedicated user and add a USER instruction before CMD or ENTRYPOINT.",
    });
  }

  if (!instructions.some((item) => item.instruction === "HEALTHCHECK")) {
    findings.push({
      id: "DF007",
      severity: "INFO",
      title: "No HEALTHCHECK instruction found",
      line: 0,
      instruction: "MISSING",
      explanation:
        "A healthcheck helps orchestrators detect and restart unhealthy containers. This is an informational recommendation.",
      recommendation:
        "Add a HEALTHCHECK that uses a lightweight command appropriate for the application.",
    });
  }

  return findings.sort((a, b) => a.line - b.line || a.id.localeCompare(b.id));
}

export function buildRecommendations(
  findings: DockerfileFinding[],
  vulnerabilities: Array<{ fixedVersion: string | null; packageName: string }>,
): string[] {
  const recommendations = Array.from(
    new Set(findings.map((item) => item.recommendation).filter(Boolean)),
  );

  const withFixes = vulnerabilities
    .filter((item) => item.fixedVersion)
    .slice(0, 10)
    .map((item) => `Update ${item.packageName} to ${item.fixedVersion} where Trivy reports a fix.`);

  for (const recommendation of withFixes) {
    if (!recommendations.includes(recommendation)) recommendations.push(recommendation);
  }

  if (recommendations.length === 0) {
    recommendations.push("No remediation actions were derived from the current findings.");
  }

  return recommendations;
}
