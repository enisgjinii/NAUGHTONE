import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { glob } from 'glob';

const SOURCE_DIR = resolve('public/Models [ UK ]');
const OUTPUT_DIR = resolve('public/models-compressed');
const REPORT_DIR = resolve('reports/models');

const GLTF_TRANSFORM = resolve(
  'node_modules/.bin',
  process.platform === 'win32' ? 'gltf-transform.cmd' : 'gltf-transform'
);

const round = (value) => Math.round(value * 100) / 100;

const run = (command, args) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(' ')}`);
  }
};

const runCapture = (command, args) => {
  const result = spawnSync(command, args, { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(' ')}`);
  }
  return result.stdout ?? '';
};

const ensureCli = () => {
  if (!existsSync(GLTF_TRANSFORM)) {
    throw new Error('Missing gltf-transform CLI. Install with: pnpm add -D @gltf-transform/cli');
  }
};

const buildMarkdown = (rows) => {
  const header = ['| Model | Original (KB) | Compressed (KB) | Saved (%) |', '| --- | ---: | ---: | ---: |'];
  const body = rows.map((row) =>
    `| ${row.model} | ${row.originalKB.toFixed(2)} | ${row.compressedKB.toFixed(2)} | ${row.savedPercent.toFixed(2)} |`
  );
  return [...header, ...body].join('\n');
};

const main = async () => {
  ensureCli();

  const glbFiles = await glob('**/*.glb', { cwd: SOURCE_DIR, nodir: true });

  if (!glbFiles.length) {
    console.log('No .glb files found in', SOURCE_DIR);
    return;
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });
  mkdirSync(REPORT_DIR, { recursive: true });

  const summary = [];

  for (const relativePath of glbFiles) {
    const input = resolve(SOURCE_DIR, relativePath);
    const output = resolve(OUTPUT_DIR, relativePath);
    const reportPath = resolve(REPORT_DIR, relativePath.replace(/\.glb$/i, '.md'));

    mkdirSync(dirname(output), { recursive: true });
    mkdirSync(dirname(reportPath), { recursive: true });

    console.log(`\nOptimizing ${relativePath}...`);
    run(GLTF_TRANSFORM, ['optimize', input, output, '--compress', 'meshopt']);

    console.log(`Generating report for ${relativePath}...`);
    const inspectOutput = runCapture(GLTF_TRANSFORM, ['inspect', output, '--format', 'md']);
    writeFileSync(reportPath, inspectOutput);

    const originalSize = statSync(input).size;
    const compressedSize = statSync(output).size;
    const savedPercent = originalSize === 0 ? 0 : round((1 - compressedSize / originalSize) * 100);

    summary.push({
      model: relativePath,
      originalKB: round(originalSize / 1024),
      compressedKB: round(compressedSize / 1024),
      savedPercent,
      output: relative(OUTPUT_DIR, output),
      report: relative(REPORT_DIR, reportPath)
    });
  }

  const summaryJsonPath = resolve(REPORT_DIR, 'summary.json');
  const summaryMdPath = resolve(REPORT_DIR, 'summary.md');

  writeFileSync(summaryJsonPath, JSON.stringify(summary, null, 2));
  writeFileSync(summaryMdPath, buildMarkdown(summary));

  console.log('\nDone.');
  console.log('Compressed models:', OUTPUT_DIR);
  console.log('Reports (Markdown):', REPORT_DIR);
  console.log('Summary JSON:', summaryJsonPath);
  console.log('Summary Markdown:', summaryMdPath);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
