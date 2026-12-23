package test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/require"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	apipb "github.com/usememos/memos/proto/gen/api"
	"github.com/usememos/memos/store"
)

// A saved view may reference a space by filter from outside that space.
// An instance administrator who has not joined the space must still be
// able to load it; a regular non-member must not.
func TestSpaceFilterAdminExemption(t *testing.T) {
	ctx := context.Background()
	ts := NewTestService(t)
	defer ts.Cleanup()

	owner, err := ts.CreateRegularUser(ctx, "space-filter-owner")
	require.NoError(t, err)
	admin, err := ts.CreateHostUser(ctx, "space-filter-admin")
	require.NoError(t, err)
	outsider, err := ts.CreateRegularUser(ctx, "space-filter-outsider")
	require.NoError(t, err)

	space, err := ts.Store.CreateSpace(ctx, &store.Space{UID: "space-filter-scope", Title: "Scope"}, owner.ID)
	require.NoError(t, err)
	_, err = ts.Store.CreateMemo(ctx, &store.Memo{
		UID: "space-filter-memo", CreatorID: owner.ID, Content: "in space", Visibility: store.Public, SpaceID: &space.ID,
	})
	require.NoError(t, err)

	filter := `space == "spaces/` + space.UID + `"`

	adminResponse, err := ts.Service.ListMemos(ts.CreateUserContext(ctx, admin.ID), &apipb.ListMemosRequest{
		PageSize: 10,
		Filter:   filter,
	})
	require.NoError(t, err)
	require.Len(t, adminResponse.Memos, 1)

	_, err = ts.Service.ListMemos(ts.CreateUserContext(ctx, outsider.ID), &apipb.ListMemosRequest{
		PageSize: 10,
		Filter:   filter,
	})
	require.Error(t, err)
	require.Equal(t, codes.NotFound, status.Code(err))
}
