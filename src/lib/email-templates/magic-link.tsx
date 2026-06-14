import * as React from "react";
import { Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface MagicLinkEmailProps {
  siteName: string;
  confirmationUrl?: string;
  token?: string;
}

export const MagicLinkEmail = ({ token }: MagicLinkEmailProps) => (
  <BrandedEmail preview="Dein Trading Flow Sicherheitscode">
    <Text style={styles.heading}>Dein Sicherheitscode</Text>
    <Text style={styles.paragraph}>
      Gib diesen 8-stelligen Code in der App ein, um deine Aktion zu bestätigen
      (Login, Account-Verifizierung oder Account-Löschung).
    </Text>
    {token ? (
      <>
        <Text style={styles.codeLabel}>Code</Text>
        <Text style={styles.codeBox}>{token}</Text>
      </>
    ) : null}
    <Text style={styles.small}>
      Der Code läuft in wenigen Minuten ab. Wenn du das nicht angefordert hast,
      ignoriere diese E-Mail.
    </Text>
  </BrandedEmail>
);

export default MagicLinkEmail;
