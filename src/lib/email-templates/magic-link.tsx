import * as React from "react";
import { Button, Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface MagicLinkEmailProps {
  siteName: string;
  confirmationUrl: string;
  token?: string;
}

export const MagicLinkEmail = ({ confirmationUrl, token }: MagicLinkEmailProps) => (
  <BrandedEmail preview="Dein Login-Code für Trading Flow">
    <Text style={styles.heading}>Dein Login-Code</Text>
    <Text style={styles.paragraph}>
      Gib den folgenden 6-stelligen Code in der App ein, um dich einzuloggen.
    </Text>
    {token ? <Text style={styles.codeBox}>{token}</Text> : null}
    <Text style={styles.paragraph}>Oder klicke auf den Button:</Text>
    <Button href={confirmationUrl} style={styles.button}>
      Jetzt einloggen
    </Button>
    <Text style={styles.small}>
      Dieser Code läuft in wenigen Minuten ab. Wenn du keinen Login angefordert hast,
      kannst du diese E-Mail ignorieren.
    </Text>
  </BrandedEmail>
);

export default MagicLinkEmail;
