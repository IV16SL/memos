package test

import (
	"context"
	"fmt"
	"testing"

	"github.com/stretchr/testify/require"

	apipb "github.com/usememos/memos/proto/gen/api"
	"github.com/usememos/memos/store"
)

func TestGetSpaceOrder(t *testing.T) {
	ctx := context.Background()

	t.Run("GetSpaceOrder success", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)

		resp, err := ts.Service.GetSpaceOrder(userCtx, &apipb.GetSpaceOrderRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
		})
		require.NoError(t, err)
		require.NotNil(t, resp)
		require.Empty(t, resp.Names)
	})

	t.Run("GetSpaceOrder permission denied for different user", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user1, err := ts.CreateRegularUser(ctx, "user1")
		require.NoError(t, err)
		user2, err := ts.CreateRegularUser(ctx, "user2")
		require.NoError(t, err)

		user2Ctx := ts.CreateUserContext(ctx, user2.ID)
		_, err = ts.Service.GetSpaceOrder(user2Ctx, &apipb.GetSpaceOrderRequest{
			Parent: fmt.Sprintf("users/%s", user1.Username),
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "permission denied")
	})
}

func TestReorderSpaces(t *testing.T) {
	ctx := context.Background()

	createSpaces := func(t *testing.T, ts *TestService, user *store.User, uids ...string) []string {
		t.Helper()
		created := make([]string, 0, len(uids))
		for _, uid := range uids {
			space, err := ts.Store.CreateSpace(ctx, &store.Space{UID: uid, Title: uid}, user.ID)
			require.NoError(t, err)
			created = append(created, fmt.Sprintf("spaces/%s", space.UID))
		}
		return created
	}

	t.Run("ReorderSpaces success", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)
		created := createSpaces(t, ts, user, "first", "second", "third")

		resp, err := ts.Service.ReorderSpaces(userCtx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{created[2], created[0], created[1]},
		})
		require.NoError(t, err)
		require.NotNil(t, resp)
		require.Equal(t, []string{created[2], created[0], created[1]}, resp.Names)

		// The new order is persisted.
		orderResp, err := ts.Service.GetSpaceOrder(userCtx, &apipb.GetSpaceOrderRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
		})
		require.NoError(t, err)
		require.Equal(t, []string{created[2], created[0], created[1]}, orderResp.Names)
	})

	t.Run("ReorderSpaces accepts a subset", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)
		created := createSpaces(t, ts, user, "first", "second")

		resp, err := ts.Service.ReorderSpaces(userCtx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{created[1]},
		})
		require.NoError(t, err)
		require.Equal(t, []string{created[1]}, resp.Names)
	})

	t.Run("ReorderSpaces permission denied for different user", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user1, err := ts.CreateRegularUser(ctx, "user1")
		require.NoError(t, err)
		user2, err := ts.CreateRegularUser(ctx, "user2")
		require.NoError(t, err)
		created := createSpaces(t, ts, user1, "first")

		user2Ctx := ts.CreateUserContext(ctx, user2.ID)
		_, err = ts.Service.ReorderSpaces(user2Ctx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user1.Username),
			Names:  []string{created[0]},
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "permission denied")
	})

	t.Run("ReorderSpaces unauthenticated", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		created := createSpaces(t, ts, user, "first")

		_, err = ts.Service.ReorderSpaces(ctx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{created[0]},
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "user not authenticated")
	})

	t.Run("ReorderSpaces invalid name format", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)

		_, err = ts.Service.ReorderSpaces(userCtx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{"not-a-space"},
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "invalid space name")
	})

	t.Run("ReorderSpaces rejects duplicate names", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)
		created := createSpaces(t, ts, user, "first")

		_, err = ts.Service.ReorderSpaces(userCtx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{created[0], created[0]},
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "duplicate space name")
	})

	t.Run("ReorderSpaces rejects a space the user is not a member of", func(t *testing.T) {
		ts := NewTestService(t)
		defer ts.Cleanup()

		user, err := ts.CreateRegularUser(ctx, "testuser")
		require.NoError(t, err)
		userCtx := ts.CreateUserContext(ctx, user.ID)

		_, err = ts.Service.ReorderSpaces(userCtx, &apipb.ReorderSpacesRequest{
			Parent: fmt.Sprintf("users/%s", user.Username),
			Names:  []string{"spaces/nope"},
		})
		require.Error(t, err)
		require.Contains(t, err.Error(), "space not found")
	})
}
