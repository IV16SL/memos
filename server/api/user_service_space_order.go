package api

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	apipb "github.com/usememos/memos/proto/gen/api"
	"github.com/usememos/memos/store"
)

// GetSpaceOrder returns the user's preferred space order as an ordered list
// of space resource names. Spaces the user has never ordered keep the server
// order after the listed ones.
func (s *APIService) GetSpaceOrder(ctx context.Context, request *apipb.GetSpaceOrderRequest) (*apipb.GetSpaceOrderResponse, error) {
	user, err := ResolveUserByName(ctx, s.Store, request.Parent)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid user name: %v", err)
	}
	if user == nil {
		return nil, status.Errorf(codes.NotFound, "user not found")
	}
	if err := s.requireCallerIs(ctx, user); err != nil {
		return nil, err
	}

	spaceNames, err := s.Store.GetUserSpaceOrder(ctx, user.ID)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get space order: %v", err)
	}

	return &apipb.GetSpaceOrderResponse{
		Names: spaceNames,
	}, nil
}

// ReorderSpaces reorders a user's spaces.
func (s *APIService) ReorderSpaces(ctx context.Context, request *apipb.ReorderSpacesRequest) (*apipb.ReorderSpacesResponse, error) {
	user, err := ResolveUserByName(ctx, s.Store, request.Parent)
	if err != nil {
		return nil, status.Errorf(codes.InvalidArgument, "invalid user name: %v", err)
	}
	if user == nil {
		return nil, status.Errorf(codes.NotFound, "user not found")
	}
	if err := s.requireCallerIs(ctx, user); err != nil {
		return nil, err
	}

	memberSpaces, err := s.Store.ListSpaces(ctx, &store.FindSpace{MemberUserID: &user.ID})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to list spaces: %v", err)
	}
	owned := make(map[string]struct{}, len(memberSpaces))
	for _, space := range memberSpaces {
		owned[buildSpaceName(space.UID)] = struct{}{}
	}

	seen := make(map[string]struct{}, len(request.Names))
	for _, name := range request.Names {
		if _, err := ExtractSpaceUIDFromName(name); err != nil {
			return nil, status.Errorf(codes.InvalidArgument, "invalid space name: %v", err)
		}
		if _, ok := seen[name]; ok {
			return nil, status.Errorf(codes.InvalidArgument, "duplicate space name: %s", name)
		}
		seen[name] = struct{}{}
		if _, ok := owned[name]; !ok {
			return nil, status.Errorf(codes.InvalidArgument, "space not found: %s", name)
		}
	}
	if err := s.Store.ReorderUserSpaceOrder(ctx, user.ID, request.Names); err != nil {
		return nil, status.Errorf(codes.Internal, "failed to reorder spaces: %v", err)
	}

	return &apipb.ReorderSpacesResponse{
		Names: request.Names,
	}, nil
}
