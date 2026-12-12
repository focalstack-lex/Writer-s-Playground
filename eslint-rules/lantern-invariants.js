// =============================================
// lantern-invariants.js - Lantern and Severus invariant ESLint rules
// =============================================
// Enforces:
//   lantern/no-emoji              Strict Zero-Emoji Directive
//   lantern/no-dash-punctuation   Strict Zero-Em-Dash Directive (em/en dash)
//   lantern/no-silent-catch       No empty catch blocks without a rationale comment
//   lantern/no-hardcoded-secret   No credentials or API keys in source
//   lantern/no-hardcoded-hex      No raw hex color strings inside React UI components
//   lantern/central-icon-registry Import lucide-react icons only via src/components/ui/icons.ts

const DASH_PATTERN = /[\u2013\u2014]/g;
const ALLOWED_PICTOGRAPHS = new Set(["\u00A9", "\u00AE", "\u2122", "\u2139"]);
const EMOJI_PATTERN = /\p{Extended_Pictographic}/gu;
const HEX_COLOR_PATTERN = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;

const SECRET_PATTERNS = [
  { label: "an OpenAI style sk- key", re: /\bsk-[A-Za-z0-9_-]{20,}/ },
  { label: "a GitHub personal access token", re: /\bgh[pousr]_[A-Za-z0-9]{20,}/ },
  { label: "a GitHub fine grained token", re: /\bgithub_pat_[A-Za-z0-9_]{20,}/ },
  { label: "a Google API key", re: /\bAIza[0-9A-Za-z_-]{30,}/ },
  { label: "a Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { label: "a JSON Web Token", re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/ },
  { label: "an AWS access key id", re: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/ },
  { label: "a private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

function describeMatch(sourceCode, index) {
  const loc = sourceCode.getLocFromIndex(index);
  return { line: loc.line, column: loc.column };
}

function scanRawText(context, pattern, messageId) {
  const sourceCode = context.sourceCode ?? context.getSourceCode();
  const text = sourceCode.getText();
  pattern.lastIndex = 0;

  let match;
  while ((match = pattern.exec(text)) !== null) {
    context.report({
      loc: describeMatch(sourceCode, match.index),
      messageId,
      data: { sample: match[0] },
    });
    if (match.index === pattern.lastIndex) {
      pattern.lastIndex += 1;
    }
  }
}

const noEmoji = {
  meta: {
    type: "problem",
    docs: { description: "Disallow emoji characters in source, UI copy, and comments" },
    schema: [],
    messages: {
      emoji: "Emoji are banned (Strict Zero-Emoji Directive). Use icons from src/components/ui/icons.ts. Found: {{sample}}",
    },
  },
  create(context) {
    return {
      Program() {
        const sourceCode = context.sourceCode ?? context.getSourceCode();
        const text = sourceCode.getText();
        EMOJI_PATTERN.lastIndex = 0;
        let match;
        while ((match = EMOJI_PATTERN.exec(text)) !== null) {
          if (!ALLOWED_PICTOGRAPHS.has(match[0])) {
            context.report({
              loc: describeMatch(sourceCode, match.index),
              messageId: "emoji",
              data: { sample: match[0] },
            });
          }
        }
      },
    };
  },
};

const noDashPunctuation = {
  meta: {
    type: "problem",
    docs: { description: "Disallow em-dashes and en-dashes in source, copy, and comments" },
    schema: [],
    messages: {
      dash: "Em-dashes and en-dashes are banned (Strict Zero-Em-Dash Directive). Use standard punctuation or a single hyphen. Found: {{sample}}",
    },
  },
  create(context) {
    return {
      Program() {
        scanRawText(context, DASH_PATTERN, "dash");
      },
    };
  },
};

const noSilentCatch = {
  meta: {
    type: "problem",
    docs: { description: "Disallow empty catch blocks that swallow errors silently" },
    schema: [],
    messages: {
      silent: "Catch block swallows error silently. Log it, surface it, rethrow it, or explain in a comment why ignoring is safe.",
    },
  },
  create(context) {
    return {
      CatchClause(node) {
        if (node.body.body.length > 0) return;
        const sourceCode = context.sourceCode ?? context.getSourceCode();
        if (sourceCode.getCommentsInside(node.body).length > 0) return;
        context.report({ node, messageId: "silent" });
      },
    };
  },
};

const noHardcodedSecret = {
  meta: {
    type: "problem",
    docs: { description: "Disallow hardcoded credentials and API keys in source" },
    schema: [],
    messages: {
      secret: "Detected {{label}} in source. Move secrets to .env and keep them out of git.",
    },
  },
  create(context) {
    function check(value, node) {
      if (typeof value !== "string") return;
      for (const { label, re } of SECRET_PATTERNS) {
        if (re.test(value)) {
          context.report({ node, messageId: "secret", data: { label } });
          return;
        }
      }
    }
    return {
      Literal(node) {
        check(node.value, node);
      },
      TemplateElement(node) {
        check(node.value.raw, node);
      },
    };
  },
};

const noHardcodedHex = {
  meta: {
    type: "problem",
    docs: { description: "Disallow hardcoded hex colors inside UI components; use CSS tokens instead" },
    schema: [],
    messages: {
      hex: "Hardcoded hex color '{{sample}}' found in UI component. Declare colors as CSS tokens in src/styles/tokens.css or src/styles/scenes.css.",
    },
  },
  create(context) {
    const filename = (context.filename ?? context.getFilename()).replace(/\\/g, "/");
    const isComponent = /\/src\/(?:components|app)\//.test(filename);
    if (!isComponent) return {};

    function check(value, node) {
      if (typeof value !== "string") return;
      const match = HEX_COLOR_PATTERN.exec(value);
      if (match) {
        context.report({ node, messageId: "hex", data: { sample: match[0] } });
      }
    }

    return {
      Literal(node) {
        check(node.value, node);
      },
      TemplateElement(node) {
        check(node.value.raw, node);
      },
    };
  },
};

const centralIconRegistry = {
  meta: {
    type: "problem",
    docs: { description: "Require lucide-react icons to be imported through src/components/ui/icons.ts" },
    schema: [],
    messages: {
      direct: "Import icons from '@/components/ui/icons' instead of 'lucide-react' directly.",
    },
  },
  create(context) {
    const filename = (context.filename ?? context.getFilename()).replace(/\\/g, "/");
    if (filename.endsWith("/src/components/ui/icons.ts")) return {};
    return {
      ImportDeclaration(node) {
        if (node.source.value === "lucide-react") {
          context.report({ node, messageId: "direct" });
        }
      },
    };
  },
};

export default {
  rules: {
    "no-emoji": noEmoji,
    "no-dash-punctuation": noDashPunctuation,
    "no-silent-catch": noSilentCatch,
    "no-hardcoded-secret": noHardcodedSecret,
    "no-hardcoded-hex": noHardcodedHex,
    "central-icon-registry": centralIconRegistry,
  },
};
