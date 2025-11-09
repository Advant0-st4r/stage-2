const axios = require('axios');
const Ajv = require('ajv');
const dotenv = require('dotenv');
dotenv.config();

const ajv = new Ajv({ allErrors: true });

const SCHEMA = {
  type: 'object',
  properties: {
    compliance_score: { type: 'number' },
    severity_critical: { type: 'number' },
    severity_high: { type: 'number' },
    severity_medium: { type: 'number' },
    severity_low: { type: 'number' },
    metadata: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' },
          line: { type: 'number' },
          issue: { type: 'string' },
          suggestion: { type: 'string' }
        },
        required: ['file', 'line', 'issue', 'suggestion']
      }
    }
  },
  required: ['compliance_score', 'severity_critical', 'severity_high', 'severity_medium', 'severity_low', 'metadata']
};

const validate = ajv.compile(SCHEMA);

async function runWcagAudit({ tenant_id, code_files }) {
  if (!Array.isArray(code_files)) throw new Error('code_files must be an array');

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not set in environment');

  const fileSummaries = code_files.map(f => `FILE: ${f.path}\n${f.content}`).join('\n\n');
  
  const prompt = `Analyze these files for WCAG 2.2 AA compliance. Return JSON with compliance_score (0-100), severity counts, and metadata array of issues:\n\n${fileSummaries}\n\nOutput format: {"compliance_score":number,"severity_critical":number,"severity_high":number,"severity_medium":number,"severity_low":number,"metadata":[{"file":"string","line":number,"issue":"string","suggestion":"string"}]}`;

  const response = await axios.post('https://api.openai.com/v1/chat/completions', {
    model: process.env.MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You are an accessibility auditor. Return only valid JSON matching the schema.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.0
  }, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    }
  });

  const content = response.data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('No content in LLM response');

  try {
    const result = JSON.parse(content);
    if (!validate(result)) {
      throw new Error('LLM response did not match schema');
    }
    return result;
  } catch (e) {
    throw new Error(`Failed to parse LLM response: ${e.message}`);
  }
}

module.exports = runWcagAudit;