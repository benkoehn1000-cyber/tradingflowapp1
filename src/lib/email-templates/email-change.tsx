import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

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
      Du hast eine Änderung deiner E-Mail-Adresse von{" "}
      <strong style={{ color: "#fff" }}>{oldEmail}</strong> zu{" "}
      <strong style={{ color: "#fff" }}>{newEmail}</strong> angefordert. Gib
      den folgenden 6-stelligen Code in der App ein, um die Änderung zu
      bestätigen:
    </Text>
    {token ? <Text style={styles.codeBox}>{token}</Text> : null}
    <Text style={styles.small}>
      Wenn du diese Änderung nicht angefordert hast, sichere dein Konto
      sofort.
    </Text>
  </BrandedEmail>
);

export default EmailChangeEmail;
