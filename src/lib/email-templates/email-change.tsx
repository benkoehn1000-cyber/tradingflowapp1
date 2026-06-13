import * as React from "react";
import { Button, Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface EmailChangeEmailProps {
  siteName: string;
  oldEmail: string;
  email: string;
  newEmail: string;
  confirmationUrl: string;
  token?: string;
}

export const EmailChangeEmail = ({
  oldEmail,
  newEmail,
  confirmationUrl,
  token,
}: EmailChangeEmailProps) => (
  <BrandedEmail preview="E-Mail-Änderung bestätigen">
    <Text style={styles.heading}>E-Mail-Änderung bestätigen</Text>
    <Text style={styles.paragraph}>
      Du hast eine Änderung deiner E-Mail-Adresse von{" "}
      <strong style={{ color: "#fff" }}>{oldEmail}</strong> zu{" "}
      <strong style={{ color: "#fff" }}>{newEmail}</strong> angefordert.
    </Text>
    {token ? (
      <>
        <Text style={{ ...styles.paragraph, margin: "0 0 12px" }}>
          Bestätigungscode:
        </Text>
        <Text style={styles.codeBox}>{token}</Text>
      </>
    ) : null}
    <Button href={confirmationUrl} style={styles.button}>
      Änderung bestätigen
    </Button>
    <Text style={styles.small}>
      Wenn du diese Änderung nicht angefordert hast, sichere dein Konto sofort.
    </Text>
  </BrandedEmail>
);

export default EmailChangeEmail;
