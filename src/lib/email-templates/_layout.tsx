import * as React from "react";
import {
  Body,
  Container,
  Head,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export const BRAND = {
  name: "Trading Flow",
  tagline: "AI Powered Trading Journey",
  logoUrl: "https://tradingflow.store/__l5e/assets-v1/5f4a3c46-8632-45c7-8973-7fe7c8457cb0/app-logo.png",
  siteUrl: "https://tradingflow.store",
  primary: "#00D4A5",
  text: "#0F1115",
  textMuted: "#5B6470",
  textDim: "#8A93A0",
  border: "#E6E8EC",
  surface: "#FFFFFF",
  surfaceSoft: "#F5F7FA",
};

const fontStack =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';

interface BrandedEmailProps {
  preview: string;
  children: React.ReactNode;
}

export const BrandedEmail = ({ preview, children }: BrandedEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{preview}</Preview>
    <Body style={body}>
      <Container style={outer}>
        <Section style={header}>
          <Img
            src={BRAND.logoUrl}
            alt="Trading Flow"
            width="44"
            height="44"
            style={logoImg}
          />
        </Section>
        <Section style={content}>{children}</Section>
        <Section style={footerWrap}>
          <Text style={footerText}>
            © {new Date().getFullYear()} {BRAND.name} · {BRAND.tagline}
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

export const styles = {
  heading: {
    fontFamily: fontStack,
    fontSize: "22px",
    lineHeight: "1.25",
    fontWeight: 600,
    color: BRAND.text,
    margin: "0 0 12px",
    letterSpacing: "-0.01em",
  } as React.CSSProperties,
  paragraph: {
    fontFamily: fontStack,
    fontSize: "15px",
    lineHeight: "1.6",
    color: BRAND.textMuted,
    margin: "0 0 20px",
  } as React.CSSProperties,
  small: {
    fontFamily: fontStack,
    fontSize: "13px",
    lineHeight: "1.5",
    color: BRAND.textDim,
    margin: "20px 0 0",
  } as React.CSSProperties,
  button: {
    display: "inline-block",
    fontFamily: fontStack,
    fontSize: "15px",
    fontWeight: 600,
    color: "#0F1115",
    backgroundColor: BRAND.primary,
    padding: "12px 22px",
    borderRadius: "10px",
    textDecoration: "none",
  } as React.CSSProperties,
  link: {
    color: BRAND.primary,
    textDecoration: "none",
    fontFamily: fontStack,
  } as React.CSSProperties,
  codeLabel: {
    fontFamily: fontStack,
    fontSize: "12px",
    lineHeight: "1.4",
    color: BRAND.textDim,
    margin: "0 0 8px",
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
    fontWeight: 600,
  } as React.CSSProperties,
  codeBox: {
    fontFamily: '"SF Mono", Menlo, Consolas, "Courier New", monospace',
    fontSize: "30px",
    fontWeight: 700,
    letterSpacing: "6px",
    color: BRAND.text,
    backgroundColor: BRAND.surfaceSoft,
    border: `1px solid ${BRAND.border}`,
    borderRadius: "12px",
    padding: "16px 20px",
    textAlign: "center" as const,
    margin: "0 0 20px",
    WebkitUserSelect: "all" as const,
    userSelect: "all" as const,
    wordBreak: "break-all" as const,
  } as React.CSSProperties,
};

const body: React.CSSProperties = {
  backgroundColor: "#ffffff",
  margin: 0,
  padding: 0,
  fontFamily: fontStack,
};
const outer: React.CSSProperties = {
  width: "100%",
  maxWidth: "520px",
  margin: "0 auto",
  padding: "32px 20px",
};
const header: React.CSSProperties = {
  padding: "0 0 20px",
  textAlign: "center" as const,
};
const logoImg: React.CSSProperties = {
  display: "inline-block",
  borderRadius: "10px",
  margin: "0 auto",
};
const content: React.CSSProperties = { padding: "8px 4px 0" };
const footerWrap: React.CSSProperties = {
  padding: "24px 4px 0",
  marginTop: "24px",
  borderTop: `1px solid ${BRAND.border}`,
};
const footerText: React.CSSProperties = {
  fontFamily: fontStack,
  fontSize: "12px",
  lineHeight: "1.5",
  color: BRAND.textDim,
  margin: 0,
  textAlign: "center" as const,
};
