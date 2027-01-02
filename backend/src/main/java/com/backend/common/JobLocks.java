package com.backend.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

@Component
@RequiredArgsConstructor
public class JobLocks {
    private final DataSource source;

    public interface Lease extends AutoCloseable {
        @Override void close();
    }

    // Named locks are connection-scoped. Keep this session outside the per-match transactions.
    public boolean isRunning(String job) {
        try (Connection session = source.getConnection()) {
            return query(session, "SELECT IS_USED_LOCK(?) IS NOT NULL", "footpass:" + session.getCatalog() + ":" + job);
        } catch (SQLException failure) {
            throw new IllegalStateException("Job status unavailable", failure);
        }
    }

    public Lease tryAcquire(String job) {
        try {
            Connection session = source.getConnection();
            try {
                String key = "footpass:" + session.getCatalog() + ":" + job;
                if (query(session, "SELECT GET_LOCK(?, 0)", key))
                    return () -> release(session, key);
            } catch (SQLException failure) {
                discard(session, failure);
                throw failure;
            }
            session.close();
            return null;
        } catch (SQLException failure) {
            throw new IllegalStateException("Job coordination unavailable", failure);
        }
    }

    private boolean query(Connection session, String sql, String key) throws SQLException {
        try (var stmt = session.prepareStatement(sql)) {
            stmt.setString(1, key);
            try (var row = stmt.executeQuery()) {
                if (!row.next() || row.getObject(1) == null) throw new SQLException("Job lock unavailable");
                return row.getInt(1) == 1;
            }
        }
    }

    private void release(Connection session, String key) {
        try {
            if (!query(session, "SELECT RELEASE_LOCK(?)", key))
                throw new SQLException("Job lock ownership lost");
            session.close();
        } catch (SQLException failure) {
            discard(session, failure);
            throw new IllegalStateException("Job release failed", failure);
        }
    }

    private void discard(Connection session, SQLException failure) {
        // Never return a session that might still own the lock to the pool.
        try {
            session.abort(Runnable::run);
        } catch (SQLException ex) {
            failure.addSuppressed(ex);
        }
        try {
            session.close();
        } catch (SQLException ex) {
            failure.addSuppressed(ex);
        }
    }
}
