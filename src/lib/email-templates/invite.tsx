import * as React from "react";
import { Button, Text } from "@react-email/components";
import { BrandedEmail, styles } from "./_layout";

interface InviteEmailProps {
  siteName: string;
  siteUrl: string;
  confirmationUrl: string;
}

export const InviteEmail = ({ confirmationUrl }: InviteEmailProps) => (
  <BrandedEmail preview="Du wurdest zu Trading Flow eingeladen">
    <Text style={styles.heading}>Du wurdest eingeladen</Text>
    <Text style={styles.paragraph}>
      Jemand hat dich eingeladen, Trading Flow beizutreten. Klicke unten, um
      deinen Account zu erstellen.
    </Text>
    <Button href={confirmationUrl} style={styles.button}>
      Einladung annehmen
    </Button>
    <Text style={styles.small}>
      Du hast die Einladung nicht erwartet? Ignoriere diese E-Mail.
    </Text>
  </BrandedEmail>
);

export default InviteEmail;
