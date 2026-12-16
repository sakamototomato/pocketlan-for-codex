import { KeyObject, webcrypto, X509Certificate } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BasicConstraintsExtension, ExtendedKeyUsageExtension, Extension, KeyUsageFlags, KeyUsagesExtension,
  SubjectAlternativeNameExtension, X509CertificateGenerator } from '@peculiar/x509'
import { AsnConvert } from '@peculiar/asn1-schema'
import { GeneralName, GeneralSubtree, GeneralSubtrees, NameConstraints, id_ce_nameConstraints } from '@peculiar/asn1-x509'

async function issue(dir, certDir, hostname) {
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1) }
  const issuer = await webcrypto.subtle.generateKey(algorithm, false, ['sign', 'verify'])
  const site = await webcrypto.subtle.generateKey(algorithm, true, ['sign', 'verify'])
  const until = days => new Date(Date.now() + days * 86400000)
  const issuerName = 'CN=Codex LAN Local CA'
  const subtree = new GeneralSubtree({ base: new GeneralName({ dNSName: hostname }) })
  const constraints = new NameConstraints({ permittedSubtrees: new GeneralSubtrees([subtree]) })
  const ca = await X509CertificateGenerator.createSelfSigned({
    name: issuerName, keys: issuer, notAfter: until(3650),
    extensions: [new BasicConstraintsExtension(true, 0, true),
      new KeyUsagesExtension(KeyUsageFlags.keyCertSign | KeyUsageFlags.cRLSign, true),
      new Extension(id_ce_nameConstraints, true, AsnConvert.serialize(constraints))]
  }, webcrypto)
  const cert = await X509CertificateGenerator.create({
    subject: 'CN=' + hostname, issuer: issuerName, publicKey: site.publicKey, signingKey: issuer.privateKey,
    notAfter: until(397), extensions: [new BasicConstraintsExtension(false, undefined, true),
      new KeyUsagesExtension(KeyUsageFlags.digitalSignature | KeyUsageFlags.keyEncipherment, true),
      new ExtendedKeyUsageExtension(['1.3.6.1.5.5.7.3.1']), new SubjectAlternativeNameExtension([{ type: 'dns', value: hostname }])]
  }, webcrypto)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stage = mkdtempSync(join(dir, 'issue-'))
  try {
    writeFileSync(join(stage, 'ca.pem'), ca.toString('pem'))
    writeFileSync(join(stage, 'codex-lan-ca.cer'), Buffer.from(ca.rawData))
    writeFileSync(join(stage, 'server.pem'), cert.toString('pem'))
    writeFileSync(join(stage, 'server.key'), KeyObject.from(site.privateKey).export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
    try { renameSync(stage, certDir) }
    catch (error) { if (!existsSync(certDir)) throw error }
  } finally { rmSync(stage, { recursive: true, force: true }) }
}

export async function localTLS(dir, hostname) {
  const certDir = join(dir, hostname)
  if (!existsSync(certDir)) await issue(dir, certDir, hostname)
  const ca = readFileSync(join(certDir, 'codex-lan-ca.cer'))
  return { ca, fingerprint: new X509Certificate(ca).fingerprint256,
    key: readFileSync(join(certDir, 'server.key')), cert: readFileSync(join(certDir, 'server.pem')) }
}
