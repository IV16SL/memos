# API Changelog

Breaking and deprecated changes to the public API in `proto/api/`, newest release first. Additive changes are not listed.

The Proto Linter workflow runs `buf breaking` against the base commit and fails when a schema break lands without an edit to
this file. It cannot see REST route changes in `google.api.http` annotations or behavior changes with an unchanged schema;
record those by hand.

Add entries under a `## Unreleased` heading. After the release ships, rename it to the release tag.

```markdown
## Unreleased

### Breaking

- `MemoService.CreateMemo` and `MemoService.UpdateMemo` return HTTP 413 on the REST API when memo
  content exceeds the byte limit. The message includes the limit. Clients can identify this refusal by
  `QUOTA_EXCEEDED` with metric `MEMO_CONTENT_BYTES`.

- `MemoService.ListShortcuts`: removed. Use `UserService.ListMemoViews`.

### Deprecated

- `Memo.unassigned`: use an unset `Memo.space`. Removed in a later release.
```

## Unreleased

### Breaking

- A comment is a memo with a `parent`, and the comment-specific surface is removed:
  - `MemoService.ListMemos` returns comments. Add `parent == null` to `filter` to list top-level memos only, the
    previous behavior. `filter` gains the field `parent` (a memo resource name, or `null`); it supports `==` and
    comparisons against `null`. `UserService.GetUserStats` and `ListUserStats` count comments unless their `filter`
    excludes them the same way.
  - `MemoService.ListMemoComments` and `ListMemoCommentsRequest`/`ListMemoCommentsResponse` are removed, with
    `GET /api/memos/{memo}/comments`. Use `ListMemos` with `filter: parent == "memos/{memo}"`. Each comment is listed
    by its own audience; the listing neither requires nor grants access to the parent.
  - `MemoService.CreateMemoComment` and `CreateMemoCommentRequest` are removed, with
    `POST /api/memos/{memo}/comments`. Use `CreateMemo` with `memo.parent` set; `Memo.parent` is now settable on
    creation and immutable afterwards. The created memo's `parent` is populated in the response.
  - `MemoRelation.Type.COMMENT` is removed and its number reserved. `Memo.relations`, `ListMemoRelations` and
    `SetMemoRelations` carry `REFERENCE` relations only. Read `Memo.parent` for a comment's parent and the new
    `Memo.comment_count` for the number of comments on a memo.
  - The MCP tools `memo_list_memo_comments` and `memo_create_memo_comment` are removed; `memo_list_memos` and
    `memo_create_memo` cover them.
  - `Memo.comment_count` takes field number 13, and `tags`, `property`, `snippet`, `create_time` and `update_time`
    move to 14 through 18. JSON field names are unchanged; clients that use the binary protobuf encoding must
    regenerate from the new schema.
- `IdentityProviderService.UpdateIdentityProvider` returns `INVALID_ARGUMENT` for an `update_mask` path other than
  `title`, `identifier_filter` or `config`. Such paths were ignored before.
- `UserService.UpdateUserNotification` and `DeleteUserNotification` return `INVALID_ARGUMENT` for a notification ID that
  is not a positive 32-bit integer. An ID from -2147483648 through 0 returned `NOT_FOUND` before. An ID outside the
  32-bit range was truncated to 32 bits, so the call returned `NOT_FOUND` or `PERMISSION_DENIED`, or acted on another of
  the caller's own notifications.
- `AttachmentService.DeleteAttachment` lets an instance admin delete another user's attachment, as
  `BatchDeleteAttachments` does. A caller who is neither the uploader nor an admin gets `PERMISSION_DENIED` instead of
  `NOT_FOUND`.
- `UserService.CreatePersonalAccessToken` returns `INVALID_ARGUMENT` for a negative `expires_in_days`, which created a
  token that never expires before, and for a value that puts the expiry after the year 9999, which returned `INTERNAL`
  before.
- `AttachmentService.UpdateAttachment` returns `INVALID_ARGUMENT` when `update_mask` has a path other than `filename`.
  Other paths were ignored before.
- `UserService.UpdateUserSetting` returns `INVALID_ARGUMENT` for the `GENERAL` setting when `update_mask` has a path
  other than `locale`, `memo_visibility`, `theme` or `save_media_metadata`. Other paths were ignored before.
- `UserService.UpdateUserWebhook` returns `INVALID_ARGUMENT` when `update_mask` has a path other than `url`, `display_name`
  or `signing_secret`. Other paths were ignored before.

## 26.10.0

### Breaking

- `UserService.ExportMemos` and `ExportMemosRequest` are removed. Export is an instance-administrator download at
  `GET /file/users/{username}/export`, authenticated like attachments (Bearer header or session cookie), streaming the
  archive with `Content-Disposition`. One export runs at a time per instance; a second request receives `429`. Members
  ask an administrator for their archive. `ImportMemos` is unchanged.
- Access tokens are now bound to the user's password hash and become invalid immediately after a password change or
  an administrator password reset. Pre-upgrade access tokens are also rejected; clients must refresh them or sign in
  again. The browser session that changes its own password can still refresh; other refresh sessions are revoked.

- The API no longer carries a `v1` version marker. Every client must update its paths:
  - REST routes move from `/api/v1/...` to `/api/...` (for example `GET /api/memos`). Server-sent events move from
    `/api/v1/sse` to `/api/sse`.
  - The proto package `memos.api.v1` is now `memos.api`, so Connect and gRPC procedures move from
    `/memos.api.v1.<Service>/<Method>` to `/memos.api.<Service>/<Method>`.
  - Resource types move from `memos.api.v1/<Type>` to `memos.api/<Type>`.
  - The `domain` of `google.rpc.ErrorInfo` details is now `memos.api`.
  - For this release only, requests to `/api/v1/...` and `/memos.api.v1.*` return `410 Gone` with an `UNIMPLEMENTED`
    error that points here. The next release removes these routes.
- Field numbers in every message are renumbered from 1 in declaration order, and all `reserved` ranges are removed.
  JSON field names are unchanged; clients that use the binary protobuf encoding must regenerate from the new schema.
- Names now follow AIP conventions:
  - `MemoService`: `ListMemoAttachments`, `ListMemoRelations`, `ListMemoComments`, `CreateMemoComment`,
    `ListMemoReactions`, and `UpsertMemoReaction` take `parent` instead of `name` (REST path variable
    `{parent=memos/*}`). `ListMemoCommentsResponse.memos` is now `comments`. The nested `MemoRelation.Memo` type is
    now `MemoRelation.MemoRef`. The `MemoShare` resource singular/plural is now `memoShare`/`memoShares`.
  - `UserService.ListAllUserStats` is now `ListUserStats`. It requires a `parent`: `users/-` for all users (REST
    `GET /api/users/-/stats` instead of `GET /api/users:stats`) or `users/{user}` for one user. The response field
    `stats` is now `user_stats`.
  - `BatchGetUsersRequest.usernames` is now `names` and takes resource names (`users/{user}`), not bare usernames.
  - `PersonalAccessToken.created_at`, `expires_at`, and `last_used_at` are now `create_time`, `expire_time`, and
    `last_use_time`.
  - `LinkedIdentity.idp_name` and `extern_uid` are now `identity_provider` and `external_uid`;
    `CreateLinkedIdentityRequest.idp_name` is now `identity_provider`.
  - The `MemoView` and `UserNotification` resource singulars are now `memoView` and `userNotification`.
  - `UserStats.tag_count` is now `tag_counts`.
  - `MemoImportPlan`, `MemoImportReport`, and `MemoImportIssue` are now `ImportMemosPlan`, `ImportMemosReport`, and
    `ImportMemosIssue`. `ImportMemosPlan.memos` and `attachments` are now `memo_count` and `attachment_count`;
    `ImportMemosIssue.memo` is now `memo_uid`.
  - `UserNotification.SpaceInvitationPayload.State` is now `InvitationState`.
  - `UpdateUserSettingRequest.setting` and `ListUserSettingsResponse.settings` are now `user_setting` and
    `user_settings`; `UpdateInstanceSettingRequest.setting` and `BatchGetInstanceSettingsResponse.settings` are now
    `instance_setting` and `instance_settings`.
  - `SignInResponse.access_token_expires_at` and `RefreshTokenResponse.expires_at` are both now
    `access_token_expire_time`.
  - `SignInRequest.SSOCredentials` is now `SsoCredentials`, and its `idp_name` is now `identity_provider`.
