package test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/require"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/fieldmaskpb"

	apipb "github.com/usememos/memos/proto/gen/api"
	storepb "github.com/usememos/memos/proto/gen/store"
	"github.com/usememos/memos/store"
)

func setGeneralSetting(t *testing.T, ts *TestService, general *storepb.InstanceGeneralSetting) {
	t.Helper()
	_, err := ts.Store.UpsertInstanceGeneralSettingSafely(context.Background(), &storepb.InstanceSetting{
		Key:   storepb.InstanceSettingKey_GENERAL,
		Value: &storepb.InstanceSetting_GeneralSetting{GeneralSetting: general},
	})
	require.NoError(t, err)
}

func updateGeneralSetting(ctx context.Context, ts *TestService, general *apipb.InstanceSetting_GeneralSetting) error {
	_, err := ts.Service.UpdateInstanceSetting(ctx, &apipb.UpdateInstanceSettingRequest{
		InstanceSetting: &apipb.InstanceSetting{
			Name:  "instance/settings/GENERAL",
			Value: &apipb.InstanceSetting_GeneralSetting_{GeneralSetting: general},
		},
	})
	return err
}

func givePasskey(t *testing.T, ts *TestService, userID int32) {
	t.Helper()
	_, err := ts.Store.UpsertUserSetting(context.Background(), &storepb.UserSetting{
		UserId: userID,
		Key:    storepb.UserSetting_PASSKEYS,
		Value: &storepb.UserSetting_Passkeys{Passkeys: &storepb.PasskeysUserSetting{
			Credentials: []*storepb.PasskeyCredential{{CredentialId: []byte("cred-1"), Name: "key"}},
		}},
	})
	require.NoError(t, err)
}

func linkIdentity(t *testing.T, ts *TestService, userID int32, provider string) {
	t.Helper()
	_, err := ts.Store.CreateUserIdentity(context.Background(), &store.UserIdentity{
		UserID:    userID,
		Provider:  provider,
		ExternUID: "extern-1",
	})
	require.NoError(t, err)
}

// Adapted from upstream 34e4513: with password sign-in disabled, sign-in,
// password changes/resets, and account creation are rejected for every role.
func TestDisallowPasswordAuth(t *testing.T) {
	ctx := context.Background()
	ts := NewTestService(t)
	defer ts.Cleanup()

	admin, err := ts.CreateHostUser(ctx, "admin")
	require.NoError(t, err)
	adminCtx := ts.CreateUserContext(ctx, admin.ID)
	require.NoError(t, changePassword(adminCtx, ts, admin, "admin-password"))
	user := createPasswordUser(ctx, t, ts, "alice", "alice-password")
	createTestingOAuthIdentityProvider(ctx, t, ts, "https://example.com", "company")
	setGeneralSetting(t, ts, &storepb.InstanceGeneralSetting{DisallowPasswordAuth: true})

	t.Run("rejects sign-in regardless of role or credentials", func(t *testing.T) {
		for _, username := range []string{"admin", "alice", "unknown"} {
			for _, password := range []string{username + "-password", "wrong"} {
				require.Equal(t, codes.PermissionDenied, status.Code(passwordSignIn(ctx, ts, username, password)))
			}
		}
		require.Empty(t, sessionIDs(ctx, t, ts, admin.ID))
	})

	t.Run("rejects password changes and resets without revoking sessions", func(t *testing.T) {
		userCtx := ts.CreateUserContext(ctx, user.ID)
		addSession(ctx, t, ts, user.ID, "existing")
		require.Equal(t, codes.PermissionDenied, status.Code(changePassword(userCtx, ts, user, "changed")))
		require.Equal(t, codes.PermissionDenied, status.Code(changePassword(adminCtx, ts, user, "reset")))
		require.Equal(t, codes.PermissionDenied, status.Code(changePassword(adminCtx, ts, admin, "changed")))
		require.Equal(t, []string{"existing"}, sessionIDs(ctx, t, ts, user.ID))
	})

	t.Run("rejects mixed updates atomically but allows profile edits", func(t *testing.T) {
		update := &apipb.UpdateUserRequest{
			User:       &apipb.User{Name: "users/alice", DisplayName: "Alice", Password: "reset"},
			UpdateMask: &fieldmaskpb.FieldMask{Paths: []string{"display_name", "password"}},
		}
		_, err := ts.Service.UpdateUser(adminCtx, update)
		require.Equal(t, codes.PermissionDenied, status.Code(err))
		stored, err := ts.Store.GetUser(ctx, &store.FindUser{ID: &user.ID})
		require.NoError(t, err)
		require.Equal(t, user.Nickname, stored.Nickname)

		update.UpdateMask.Paths = []string{"display_name"}
		updated, err := ts.Service.UpdateUser(adminCtx, update)
		require.NoError(t, err)
		require.Equal(t, "Alice", updated.DisplayName)
	})

	t.Run("rejects account creation by anyone", func(t *testing.T) {
		for _, caller := range []context.Context{ctx, adminCtx} {
			for _, validateOnly := range []bool{true, false} {
				_, err := ts.Service.CreateUser(caller, &apipb.CreateUserRequest{
					User:         &apipb.User{Username: "newuser", Email: "newuser@example.com", Password: "password123"},
					ValidateOnly: validateOnly,
				})
				require.Equal(t, codes.PermissionDenied, status.Code(err))
			}
		}
	})

	t.Run("original passwords work after re-enabling sign-in", func(t *testing.T) {
		setGeneralSetting(t, ts, &storepb.InstanceGeneralSetting{DisallowUserRegistration: true})
		require.NoError(t, passwordSignIn(ctx, ts, "admin", "admin-password"))
		require.NoError(t, passwordSignIn(ctx, ts, "alice", "alice-password"))
	})
}

// Fork addition: enabling the policy requires every active administrator to
// have a passkey or a linked SSO identity.
func TestEnableDisallowPasswordAuthRequiresAdminSignInMethod(t *testing.T) {
	ctx := context.Background()

	setup := func(t *testing.T) (*TestService, *store.User, context.Context) {
		t.Helper()
		ts := NewTestService(t)
		t.Cleanup(ts.Cleanup)
		admin, err := ts.CreateHostUser(ctx, "admin")
		require.NoError(t, err)
		createTestingOAuthIdentityProvider(ctx, t, ts, "https://example.com", "company")
		return ts, admin, ts.CreateUserContext(ctx, admin.ID)
	}
	enable := &apipb.InstanceSetting_GeneralSetting{DisallowPasswordAuth: true}

	t.Run("administrator without passkey or SSO identity is rejected", func(t *testing.T) {
		ts, _, adminCtx := setup(t)
		err := updateGeneralSetting(adminCtx, ts, enable)
		require.Equal(t, codes.FailedPrecondition, status.Code(err))
		require.Contains(t, err.Error(), "admin")
		general, err := ts.Store.GetInstanceGeneralSetting(ctx)
		require.NoError(t, err)
		require.False(t, general.DisallowPasswordAuth)
	})

	t.Run("administrator with passkey can enable", func(t *testing.T) {
		ts, admin, adminCtx := setup(t)
		givePasskey(t, ts, admin.ID)
		require.NoError(t, updateGeneralSetting(adminCtx, ts, enable))
	})

	t.Run("administrator with linked SSO identity can enable", func(t *testing.T) {
		ts, admin, adminCtx := setup(t)
		linkIdentity(t, ts, admin.ID, "company")
		require.NoError(t, updateGeneralSetting(adminCtx, ts, enable))
	})

	t.Run("one administrator without a method blocks enabling", func(t *testing.T) {
		ts, admin, adminCtx := setup(t)
		givePasskey(t, ts, admin.ID)
		_, err := ts.CreateHostUser(ctx, "second-admin")
		require.NoError(t, err)
		err = updateGeneralSetting(adminCtx, ts, enable)
		require.Equal(t, codes.FailedPrecondition, status.Code(err))
		require.Contains(t, err.Error(), "second-admin")
	})

	t.Run("already enabled policy is not re-validated on save", func(t *testing.T) {
		ts, _, adminCtx := setup(t)
		setGeneralSetting(t, ts, &storepb.InstanceGeneralSetting{DisallowPasswordAuth: true})
		require.NoError(t, updateGeneralSetting(adminCtx, ts, enable))
		// Turning it back off is always allowed.
		require.NoError(t, updateGeneralSetting(adminCtx, ts, &apipb.InstanceSetting_GeneralSetting{}))
	})
}
