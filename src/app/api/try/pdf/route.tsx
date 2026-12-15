// POST /api/try/pdf
//
// Renders the /try composer's story (title + ordered blocks + cover +
// chips) into a downloadable PDF via @react-pdf/renderer. Audio blocks
// render as a visual pill (play icon + bars + duration) — intentionally
// not playable inside the PDF. Video blocks are omitted.
//
// Request body shape mirrors the client's createALag slice:
//   { title, date, location, coverUri, blocks }
//
// Dep: `pnpm add @react-pdf/renderer` — not yet installed. The handler
// uses a dynamic import, so this file compiles without it; on first call
// without the dep, the response is a 500 with a clear hint.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextRequest, NextResponse } from "next/server";
import type { TryBlock } from "../../../../lib/onboarding/store/slices/createALagSlice";

export const runtime = "nodejs";

type RequestBody = {
  title?: string;
  date?: string | null;
  location?: { formattedAddress?: string | null; city?: string | null } | null;
  coverUri?: string | null;
  blocks?: TryBlock[];
};

export async function POST(req: NextRequest) {
  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const blocks = Array.isArray(body.blocks) ? body.blocks : [];

  let pdfModule: any;
  try {
    // Hidden from TypeScript so this file compiles without the dep; the
    // runtime import still works once it is installed.
    const specifier = "@react-pdf/renderer";
    pdfModule = await (Function("s", "return import(s)") as (
      s: string
    ) => Promise<any>)(specifier);
  } catch {
    return NextResponse.json(
      {
        error:
          "PDF renderer not installed. Run `pnpm add @react-pdf/renderer` and retry.",
      },
      { status: 500 }
    );
  }

  const buffer = await renderStoryPdf(pdfModule, {
    title: body.title || "",
    date: body.date || null,
    location: body.location || null,
    coverUri: body.coverUri || null,
    blocks,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="epoch-lag-story.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

type RenderData = {
  title: string;
  date: string | null;
  location: { formattedAddress?: string | null; city?: string | null } | null;
  coverUri: string | null;
  blocks: TryBlock[];
};

async function renderStoryPdf(pdf: any, data: RenderData): Promise<Buffer> {
  const { Document, Page, Text, View, Image, StyleSheet, pdf: toPdf } = pdf;

  const styles = StyleSheet.create({
    page: { padding: 48, backgroundColor: "#F3F1EB" },
    title: {
      fontFamily: "Helvetica-Bold",
      fontSize: 24,
      color: "#232323",
      textAlign: "center",
      marginBottom: 20,
    },
    coverWrap: {
      alignSelf: "center",
      padding: 12,
      paddingBottom: 32,
      backgroundColor: "#FFFFFF",
      marginBottom: 24,
    },
    cover: { width: 240, height: 240, objectFit: "cover" },
    metaRow: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      marginBottom: 24,
      borderTop: "1pt solid #D8D4C8",
      borderBottom: "1pt solid #D8D4C8",
      paddingTop: 8,
      paddingBottom: 8,
    },
    chip: {
      backgroundColor: "#FFF5E9",
      color: "#2C2C2C",
      fontSize: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    para: {
      fontFamily: "Times-Roman",
      fontSize: 11,
      lineHeight: 1.6,
      color: "#2C2C2C",
      marginBottom: 10,
    },
    transcriptLabel: {
      fontSize: 8,
      letterSpacing: 1.5,
      color: "#848484",
      marginBottom: 4,
    },
    audioPill: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#FFFFFF",
      borderRadius: 24,
      paddingHorizontal: 16,
      paddingVertical: 10,
      marginBottom: 16,
      gap: 10,
    },
    audioPlay: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#FFF5E9",
      borderWidth: 1,
      borderColor: "#EF9849",
    },
    audioBars: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 1,
      flex: 1,
    },
    audioBar: { width: 2, backgroundColor: "#EF9849", borderRadius: 1 },
    audioClock: { fontSize: 10, color: "#565656" },
    mediaImage: {
      width: "100%",
      maxHeight: 320,
      objectFit: "cover",
      marginBottom: 16,
    },
  });

  function renderBlock(b: TryBlock, i: number): any {
    if (b.type === "text") {
      if (!b.text.trim()) return null;
      const isTranscript = b.id.startsWith("text-stt-");
      const paragraphs = b.text.split(/\n{2,}/).filter(Boolean);
      return (
        <View key={b.id || i}>
          {isTranscript && (
            <Text style={styles.transcriptLabel}>TRANSCRIPT</Text>
          )}
          {paragraphs.map((p, idx) => (
            <Text key={idx} style={styles.para}>
              {p}
            </Text>
          ))}
        </View>
      );
    }
    if (b.type === "audio") {
      const bars = (b.waveform || []).slice(-40);
      return (
        <View key={b.id || i} style={styles.audioPill}>
          <View style={styles.audioPlay} />
          <View style={styles.audioBars}>
            {bars.map((level: number, idx: number) => (
              <View
                key={idx}
                style={[
                  styles.audioBar,
                  { height: Math.max(2, Math.min(18, level * 18 + 2)) },
                ]}
              />
            ))}
          </View>
          <Text style={styles.audioClock}>
            {formatClock((b.duration || 0) * 1000)}
          </Text>
        </View>
      );
    }
    const src = b.uploadedUrl || b.previewUrl || undefined;
    if (!src || b.type === "video") return null;
    if (!src.startsWith("http")) return null;
    return <Image key={b.id || i} src={src} style={styles.mediaImage} />;
  }

  const Doc = (
    <Document>
      <Page size="A4" style={styles.page}>
        {data.title ? <Text style={styles.title}>{data.title}</Text> : null}
        {data.coverUri && data.coverUri.startsWith("http") ? (
          <View style={styles.coverWrap}>
            <Image src={data.coverUri} style={styles.cover} />
          </View>
        ) : null}
        {(data.date ||
          data.location?.formattedAddress ||
          data.location?.city) && (
          <View style={styles.metaRow}>
            {data.date && (
              <Text style={styles.chip}>{formatDate(data.date)}</Text>
            )}
            {(data.location?.formattedAddress || data.location?.city) && (
              <Text style={styles.chip}>
                {data.location?.formattedAddress || data.location?.city}
              </Text>
            )}
          </View>
        )}
        {data.blocks.map((b, i) => renderBlock(b, i))}
      </Page>
    </Document>
  );

  return toPdf(Doc).toBuffer();
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
