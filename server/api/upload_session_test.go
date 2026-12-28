package api

import (
	"context"
	"database/sql"
	"fmt"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
	_ "modernc.org/sqlite"
)

func TestUploadSessionsEvictCompletedSessionsAtCapacity(t *testing.T) {
	db, err := sql.Open("sqlite", ":memory:")
	require.NoError(t, err)
	db.SetMaxOpenConns(1)
	t.Cleanup(func() { db.Close() })

	sessions := newUploadSessions(db, "sqlite", uploadKindAttachment,
		func(state int) ([]byte, error) { return []byte(fmt.Sprint(state)), nil },
		func([]byte) (int, error) { return 0, nil })
	ctx := context.Background()
	require.NoError(t, sessions.ensureTables(ctx))

	// Completed uploads keep answering retries for their TTL, but they must not
	// stop new uploads once the table reaches its session cap.
	base := time.Now().Add(uploadTTL).Unix()
	completedIDs := make([]string, 0, uploadMaxSessions)
	for i := range uploadMaxSessions {
		id := fmt.Sprintf("completed-%d", i)
		_, err := db.ExecContext(ctx, `INSERT INTO vercel_upload_session
			(id, owner_id, kind, total_size, committed_size, chunk_count, state, expire_at, complete)
			VALUES (?, 1, ?, 0, 0, 0, ?, ?, 1)`, id, uploadKindAttachment, []byte("0"), base+int64(i))
		require.NoError(t, err)
		completedIDs = append(completedIDs, id)
	}

	id, _, err := sessions.create(ctx, 2, 0, -1)
	require.NoError(t, err, "completed uploads must not block a new session")

	var total int64
	require.NoError(t, db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM vercel_upload_session WHERE kind = ?`, uploadKindAttachment).Scan(&total))
	require.EqualValues(t, uploadMaxSessions, total)

	count := func(sessionID string) int64 {
		var n int64
		require.NoError(t, db.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM vercel_upload_session WHERE id = ?`, sessionID).Scan(&n))
		return n
	}
	require.Zero(t, count(completedIDs[0]), "the oldest completed session should make room")
	require.EqualValues(t, 1, count(completedIDs[len(completedIDs)-1]))
	require.EqualValues(t, 1, count(id))
}
