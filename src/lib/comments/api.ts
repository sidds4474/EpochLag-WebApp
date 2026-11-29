import { api } from "../api/client";

type Envelope<T> = { success: boolean; message?: string; data: T };

export type CommentAuthor = {
  _id: string;
  firstName: string;
  lastName: string;
  profilePicture: string | null;
};

// BE quirk: like entries carry the liker's id in BOTH `_id` and `user`
// fields. Keep both so downstream code can key off either without a lookup.
export type CommentLike = {
  _id: string;
  firstName?: string;
  user?: string;
};

// Media attached to a comment. BE webhook populates this after each
// Cloudinary upload lands; `pendingMediaCount` on the comment counts
// uploads still in flight so the client can render placeholders.
export type CommentMedia = {
  _id: string;
  type: "image" | "audio";
  url: string;
  // Audio only — mobile prefers `url` for quick playback; HLS is a
  // fallback for longer streams.
  hlsUrl?: string | null;
  duration?: number | null;
  // Image only — used to render the thumbnail at the correct ratio so
  // the comment row doesn't jump when the image loads.
  dimensions?: { width?: number; height?: number } | null;
};

export type StoryComment = {
  _id: string;
  content: string;
  author: CommentAuthor;
  likes: CommentLike[];
  isLiked: boolean;
  createdAt: string;
  // Added in the media-comments port. Empty array for legacy text-only
  // comments; populated as uploads attach server-side.
  media?: CommentMedia[];
  pendingMediaCount?: number;
};

// Descriptor shipped in the comment POST body — the actual file bytes
// are uploaded directly to Cloudinary afterwards using the signed
// `uploads[i]` response entries.
export type CommentAttachmentDescriptor = {
  fileName: string;
  mimeType: string;
  fileSize: number;
};

// BE response for the comment-create POST: the comment itself plus one
// upload descriptor per attachment (same order). The upload descriptor
// carries a signed Cloudinary URL and the exact param fields that have
// to be echoed back verbatim with the file.
export type CommentUploadDescriptor = {
  uploadUrl: string;
  uploadParams: Record<string, string | number | null | undefined>;
};

export type PostCommentResult = {
  comment: StoryComment;
  uploads: CommentUploadDescriptor[];
};

type CommentsPagination = {
  totalPages: number;
  totalItems?: number;
  currentPage?: number;
};

export type CommentsPage = {
  comments: StoryComment[];
  pagination: CommentsPagination;
};

export async function fetchComments(
  storyId: string,
  page = 1,
  limit = 10
): Promise<CommentsPage> {
  const res = await api.get<Envelope<CommentsPage>>(
    `/api/stories/${storyId}/comments?page=${page}&limit=${limit}`
  );
  return res.data;
}

// POST a comment. Body is JSON: `content` (string, can be empty if
// `attachments` is non-empty) + optional `attachments[]` descriptors.
// The response carries the created comment AND one signed Cloudinary
// upload descriptor per attachment — the caller uploads each file
// directly, in parallel, then polls the single-comment endpoint until
// `pendingMediaCount` is zero.
export async function postComment(
  storyId: string,
  input: { content: string; attachments?: CommentAttachmentDescriptor[] },
): Promise<PostCommentResult> {
  const res = await api.post<Envelope<PostCommentResult>>(
    `/api/stories/${storyId}/comments`,
    {
      content: input.content,
      ...(input.attachments && input.attachments.length > 0
        ? { attachments: input.attachments }
        : {}),
    },
  );
  return res.data;
}

// Single-comment refresh — used to poll after background uploads land
// so the row can swap pending placeholders for real media.
export async function fetchSingleComment(
  storyId: string,
  commentId: string,
): Promise<StoryComment> {
  const res = await api.get<Envelope<{ comment: StoryComment }>>(
    `/api/stories/${storyId}/comments/${commentId}`,
  );
  return res.data.comment;
}

// Direct multipart upload to Cloudinary using the signed params from
// the comment POST response. Mirrors the prompt-voice upload: every
// signed param goes in verbatim (any rename breaks the signature) and
// the file is appended last under the field name "file". No Auth
// header, no manual Content-Type — the browser sets the multipart
// boundary.
export async function uploadCommentMediaToCloudinary(
  upload: CommentUploadDescriptor,
  blob: Blob,
  fileName: string,
): Promise<void> {
  const form = new FormData();
  for (const [k, v] of Object.entries(upload.uploadParams)) {
    if (v != null) form.append(k, String(v));
  }
  form.append("file", blob, fileName);
  const res = await fetch(upload.uploadUrl, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Cloudinary upload failed (${res.status})`);
  }
}

// BE PUT response shape is inconsistent (sometimes envelope-wrapped, sometimes
// bare, sometimes 204). Caller already knows the content it sent — no reason
// to depend on the response body. Void return.
export async function updateComment(
  storyId: string,
  commentId: string,
  content: string
): Promise<void> {
  const body = new URLSearchParams({ content });
  await api.put<unknown>(
    `/api/stories/${storyId}/comments/${commentId}`,
    body
  );
}

export async function deleteComment(
  storyId: string,
  commentId: string
): Promise<void> {
  await api.delete<Envelope<unknown>>(
    `/api/stories/${storyId}/comments/${commentId}`
  );
}

export async function toggleCommentLike(
  storyId: string,
  commentId: string
): Promise<void> {
  await api.post<Envelope<unknown>>(
    `/api/stories/${storyId}/comments/${commentId}/likes`
  );
}
