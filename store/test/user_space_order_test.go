package test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/usememos/memos/store"
)

func TestUserSpaceOrderRoundTrip(t *testing.T) {
	ctx := context.Background()
	ts := NewTestingStore(ctx, t)
	defer ts.Close()
	owner, err := createTestingHostUser(ctx, ts)
	require.NoError(t, err)
	peer, err := createTestingUserWithRole(ctx, ts, "space-order-peer", store.RoleUser)
	require.NoError(t, err)

	// No order stored yet.
	order, err := ts.GetUserSpaceOrder(ctx, owner.ID)
	require.NoError(t, err)
	require.Empty(t, order)

	// Save an order, read it back.
	require.NoError(t, ts.ReorderUserSpaceOrder(ctx, owner.ID, []string{"spaces/b", "spaces/a"}))
	order, err = ts.GetUserSpaceOrder(ctx, owner.ID)
	require.NoError(t, err)
	require.Equal(t, []string{"spaces/b", "spaces/a"}, order)

	// Reordering replaces the stored list; the other user is unaffected.
	require.NoError(t, ts.ReorderUserSpaceOrder(ctx, owner.ID, []string{"spaces/a"}))
	order, err = ts.GetUserSpaceOrder(ctx, owner.ID)
	require.NoError(t, err)
	require.Equal(t, []string{"spaces/a"}, order)
	peerOrder, err := ts.GetUserSpaceOrder(ctx, peer.ID)
	require.NoError(t, err)
	require.Empty(t, peerOrder)

	// Clearing the order stores an empty list.
	require.NoError(t, ts.ReorderUserSpaceOrder(ctx, owner.ID, []string{}))
	order, err = ts.GetUserSpaceOrder(ctx, owner.ID)
	require.NoError(t, err)
	require.Empty(t, order)
}
