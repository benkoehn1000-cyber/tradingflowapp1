import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles, BRAND } from "./_layout";

interface EmailChangeEmailProps {
  siteName: string;
  oldEmail: string;
  email: string;
  newEmail: string;
  confirmationUrl?: string;
  token?: string;
}

export const EmailChangeEmail = ({
  oldEmail,
  newEmail,
  token,
}: EmailChangeEmailProps) => (
  <BrandedEmail preview="E-Mail-Änderung bestätigen">
    <Text style={styles.heading}>E-Mail-Änderung bestätigen</Text>
    <Text style={styles.paragraph}>
      Änderung von{" "}
      <strong style={{ color: BRAND.text }}>{oldEmail}</strong> zu{" "}
      <strong style={{ color: BRAND.text }}>{newEmail}</strong>. Gib den
      folgenden 8-stelligen Code in der App ein, um die Änderung zu bestätigen.
    </Text>
    {token ? (
      <>
        <Text style={styles.codeLabel}>Code</Text>
        <Text style={styles.codeBox}>{token}</Text>
      </>
    ) : null}
    <Text style={styles.small}>
      Wenn du diese Änderung nicht angefordert hast, sichere dein Konto sofort.
    </Text>
  </BrandedEmail>
);

export default EmailChangeEmail;
