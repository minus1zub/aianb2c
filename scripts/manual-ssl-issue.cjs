const acme = require(process.env.AIAN_ACME_MODULE);
const fs = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');

const domain = 'delivery.aian14.ru';
const outputDir = process.env.AIAN_SSL_OUTPUT;
const readyFile = path.join(outputDir, 'challenge-uploaded.ok');
const challengeFile = path.join(outputDir, 'upload-this-file.txt');

async function waitForUpload() {
  const deadline = Date.now() + 45 * 60 * 1000;
  while (Date.now() < deadline) {
    try {
      await fs.access(readyFile);
      return;
    } catch {}
    await wait(1500);
  }
  throw new Error('Timed out waiting for the challenge upload confirmation.');
}

async function main() {
  await fs.mkdir(outputDir, { recursive: true });
  const accountKey = await acme.crypto.createPrivateKey();
  const [certificateKey, certificateCsr] = await acme.crypto.createCsr({ altNames: [domain] });
  const client = new acme.Client({
    directoryUrl: acme.directory.letsencrypt.production,
    accountKey,
  });

  const certificate = await client.auto({
    csr: certificateCsr,
    termsOfServiceAgreed: true,
    challengePriority: ['http-01'],
    challengeCreateFn: async (_authz, challenge, keyAuthorization) => {
      const challengePath = `/.well-known/acme-challenge/${challenge.token}`;
      const instructions = [
        'Upload exactly one text file to the website hosting.',
        `Remote path: public_html${challengePath}`,
        `File name: ${challenge.token}`,
        '',
        'File content (exactly one line):',
        keyAuthorization,
        '',
        'Do not publish the certificate or any private key.',
      ].join('\n');
      await fs.writeFile(challengeFile, instructions, 'utf8');
      process.stdout.write(`CHALLENGE_READY ${challengeFile}\n`);
      await waitForUpload();
    },
    challengeRemoveFn: async () => {},
  });

  await fs.writeFile(path.join(outputDir, 'certificate.pem'), certificate, 'utf8');
  await fs.writeFile(path.join(outputDir, 'private-key.pem'), certificateKey, 'utf8');
  await fs.writeFile(path.join(outputDir, 'complete.txt'), 'Certificate issued. Install certificate.pem and private-key.pem in Beget.\n', 'utf8');
  process.stdout.write(`CERTIFICATE_READY ${outputDir}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
