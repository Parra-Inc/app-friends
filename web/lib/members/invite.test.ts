import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { safeCallbackUrl } from "../auth/callback-url";

const future = new Date(Date.now() + 60_000);
const invitation = {
  id: "inv_1",
  workspaceId: "w1",
  role: "MEMBER",
  acceptedAt: null,
  expiresAt: future,
};

// Nothing listens here, so every send fails.
process.env.MAILHOG_HOST = "127.0.0.1";
process.env.MAILHOG_PORT = "1";

let membership: { role: string } | null;
let writes: string[];

// prisma/client.ts reuses a client it finds here, so nothing connects.
(globalThis as Record<string, unknown>).prisma = {
  user: { findUnique: async () => (membership ? { id: "u1" } : null) },
  membership: {
    findUnique: async () => membership,
    create: ({ data }: { data: { role: string } }) => writes.push(`join as ${data.role}`),
  },
  invitation: {
    findUnique: async () => invitation,
    update: () => writes.push("use invite"),
    upsert: async () => invitation,
  },
  $transaction: async (ops: unknown[]) => ops,
};

beforeEach(() => {
  membership = null;
  writes = [];
});

test("a new person joins with the invited role", async () => {
  const { acceptInvitation } = await import("./service");
  assert.equal(await acceptInvitation("t", "u1"), "w1");
  assert.deepEqual(writes, ["join as MEMBER", "use invite"]);
});

test("an owner who opens the link keeps their role and does not use the invite up", async () => {
  membership = { role: "OWNER" };
  const { acceptInvitation } = await import("./service");
  assert.equal(await acceptInvitation("t", "u1"), "w1");
  assert.deepEqual(writes, []);
});

test("the inviter learns that the email did not send, and gets the link", async () => {
  const { inviteMember } = await import("./service");
  const res = await inviteMember({
    workspaceId: "w1",
    email: " Sam@Studio.com ",
    role: "MEMBER",
    invitedById: "u0",
    inviterName: "Ann",
    workspaceName: "Studio",
  });
  assert.equal(res.emailed, false);
  assert.match(res.acceptUrl, /\/invite\/[\w-]{32}$/);
});

test("inviting an existing member says so", async () => {
  membership = { role: "MEMBER" };
  const { inviteMember } = await import("./service");
  await assert.rejects(
    inviteMember({
      workspaceId: "w1",
      email: "sam@studio.com",
      role: "MEMBER",
      invitedById: "u0",
      inviterName: "Ann",
      workspaceName: "Studio",
    }),
    /already a member/
  );
});

test("sign-in returns to the invite, and only to this site", () => {
  assert.equal(safeCallbackUrl("/invite/abc"), "/invite/abc");
  for (const bad of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/a\nb"]) {
    assert.equal(safeCallbackUrl(bad), "/dashboard");
  }
});
