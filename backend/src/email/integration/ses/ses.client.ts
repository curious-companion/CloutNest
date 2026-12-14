import {
  SESClient,
  VerifyDomainIdentityCommand,
  VerifyDomainDkimCommand,
  GetIdentityVerificationAttributesCommand,
} from "@aws-sdk/client-ses";

let sesClientInstance: SESClient | null = null;

function getSesClient() {
  if (!sesClientInstance) {
    sesClientInstance = new SESClient({
      region: "us-east-1",
    });
  }
  return sesClientInstance;
}

export const sesClient = {
  async createDomainIdentity(domain: string) {
    const client = getSesClient();

    const identity = await client.send(
      new VerifyDomainIdentityCommand({
        Domain: domain,
      })
    );

    const dkim = await client.send(
      new VerifyDomainDkimCommand({
        Domain: domain,
      })
    );

    return {
      verificationToken: identity.VerificationToken!,
      dkimTokens: dkim.DkimTokens || [],
    };
  },

  async isDomainVerified(domain: string) {
    const client = getSesClient();

    const res = await client.send(
      new GetIdentityVerificationAttributesCommand({
        Identities: [domain],
      })
    );

    return (
      res.VerificationAttributes?.[domain]?.VerificationStatus === "Success"
    );
  },
};
