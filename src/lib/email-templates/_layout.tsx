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
  logoUrl: "https://tradingflow.store/__l5e/assets-v1/1fc4a993-b2b3-43aa-8511-d37e9b758ea0/logo.png",
  siteUrl: "https://tradingflow.store",
  primary: "#00D4A5",
  primaryDark: "#00B790",
  surface: "#0F1115",
  surfaceMuted: "#161A20",
  border: "#1F242C",
  textPrimary: "#FFFFFF",
  textMuted: "#9AA3AF",
  textDim: "#6B7280",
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
        <Section style={card}>
          <Section style={header}>
            <Img
              src={BRAND.logoUrl}
              alt="Trading Flow"
              width="48"
              height="48"
              style={logoImg}
            />
            <Text style={brandText}>
              Trading <span style={{ color: BRAND.primary }}>Flow</span>
            </Text>
          </Section>
          <Section style={content}>{children}</Section>
          <Section style={footerWrap}>
            <Text style={footerText}>
              © {new Date().getFullYear()} {BRAND.name} · {BRAND.tagline}
            </Text>
          </Section>
        </Section>
      </Container>
    </Body>
  </Html>
);

export const styles = {
  heading: {
    fontFamily: fontStack,
    fontSize: "26px",
    lineHeight: "1.2",
    fontWeight: 700,
    color: BRAND.textPrimary,
    margin: "0 0 16px",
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
    margin: "24px 0 0",
  } as React.CSSProperties,
  button: {
    display: "inline-block",
    fontFamily: fontStack,
    fontSize: "15px",
    fontWeight: 600,
    color: "#0F1115",
    backgroundColor: BRAND.primary,
    padding: "14px 26px",
    borderRadius: "12px",
    textDecoration: "none",
  } as React.CSSProperties,
  link: {
    color: BRAND.primary,
    textDecoration: "none",
    fontFamily: fontStack,
  } as React.CSSProperties,
  codeBox: {
    fontFamily: '"SF Mono", Menlo, Consolas, monospace',
    fontSize: "32px",
    fontWeight: 700,
    letterSpacing: "10px",
    color: BRAND.textPrimary,
    backgroundColor: BRAND.surfaceMuted,
    border: `1px solid ${BRAND.border}`,
    borderRadius: "14px",
    padding: "18px 24px",
    textAlign: "center" as const,
    margin: "0 0 24px",
  } as React.CSSProperties,
};

const body: React.CSSProperties = {
  backgroundColor: "#ffffff",
  margin: 0,
  padding: "0",
  fontFamily: fontStack,
};
const outer: React.CSSProperties = {
  width: "100%",
  maxWidth: "560px",
  margin: "0 auto",
  padding: "32px 16px",
};
const card: React.CSSProperties = {
  backgroundColor: BRAND.surface,
  borderRadius: "20px",
  border: `1px solid ${BRAND.border}`,
  overflow: "hidden",
};
const header: React.CSSProperties = {
  padding: "28px 32px 0",
  textAlign: "center" as const,
};
const logoImg: React.CSSProperties = {
  display: "inline-block",
  borderRadius: "12px",
  margin: "0 auto",
};
const brandText: React.CSSProperties = {
  fontFamily: fontStack,
  fontSize: "20px",
  fontWeight: 700,
  color: BRAND.textPrimary,
  letterSpacing: "-0.01em",
  margin: "10px 0 0",
};
const content: React.CSSProperties = { padding: "28px 32px 8px" };
const footerWrap: React.CSSProperties = {
  padding: "16px 32px 28px",
  borderTop: `1px solid ${BRAND.border}`,
  marginTop: "16px",
};
const footerText: React.CSSProperties = {
  fontFamily: fontStack,
  fontSize: "12px",
  lineHeight: "1.5",
  color: BRAND.textDim,
  margin: 0,
  textAlign: "center" as const,
};
