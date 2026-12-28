package api

import (
	"context"
	"strings"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	storepb "github.com/usememos/memos/proto/gen/store"
	"github.com/usememos/memos/store"
)

// validatePasswordSignInDisableTransition guards the off-to-on transition of
// DisallowPasswordAuth. Password sign-in is disabled for everyone once the
// policy is on, administrators included, so every active administrator must
// already have another way in: a passkey credential or a linked SSO identity.
// Instances where the policy is already on are not re-validated, and turning
// it off is always allowed.
func (s *APIService) validatePasswordSignInDisableTransition(ctx context.Context, proposed *storepb.InstanceGeneralSetting) error {
	if proposed == nil || !proposed.DisallowPasswordAuth {
		return nil
	}
	current, err := s.Store.GetInstanceGeneralSetting(ctx)
	if err != nil {
		return status.Errorf(codes.Internal, "failed to get instance general setting: %v", err)
	}
	if current.DisallowPasswordAuth {
		return nil
	}

	adminRole := store.RoleAdmin
	normalStatus := store.Normal
	admins, err := s.Store.ListUsers(ctx, &store.FindUser{
		Role:      &adminRole,
		RowStatus: &normalStatus,
	})
	if err != nil {
		return status.Errorf(codes.Internal, "failed to list administrators: %v", err)
	}

	var lockedOut []string
	for _, admin := range admins {
		hasSignInMethod, err := s.adminHasNonPasswordSignIn(ctx, admin.ID)
		if err != nil {
			return err
		}
		if !hasSignInMethod {
			lockedOut = append(lockedOut, admin.Username)
		}
	}
	if len(lockedOut) > 0 {
		return status.Errorf(codes.FailedPrecondition,
			"cannot disable password sign-in: administrator(s) %s have no passkey or linked SSO identity and would be locked out",
			strings.Join(lockedOut, ", "))
	}
	return nil
}

func (s *APIService) adminHasNonPasswordSignIn(ctx context.Context, userID int32) (bool, error) {
	identities, err := s.Store.ListUserIdentities(ctx, &store.FindUserIdentity{UserID: &userID})
	if err != nil {
		return false, status.Errorf(codes.Internal, "failed to list administrator identities: %v", err)
	}
	if len(identities) > 0 {
		return true, nil
	}
	passkeys, err := s.getUserPasskeys(ctx, userID)
	if err != nil {
		return false, status.Errorf(codes.Internal, "failed to get administrator passkeys: %v", err)
	}
	return len(passkeys.GetCredentials()) > 0, nil
}
