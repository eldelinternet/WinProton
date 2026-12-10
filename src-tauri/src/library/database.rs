//! Opens the library database and keeps its schema up to date.

use std::path::Path; // Location of the database file

use rusqlite::Connection; // SQLite connection

// CONSTANTS
// Schema changes in order; the database's user_version says how many were applied
const MIGRATIONS: [&str; 1] = [
    // 1: library folders and games
    "CREATE TABLE library_folders (
        id INTEGER PRIMARY KEY,
        path TEXT NOT NULL UNIQUE COLLATE NOCASE,
        is_default INTEGER NOT NULL DEFAULT 0,
        added_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE games (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        install_path TEXT NOT NULL UNIQUE COLLATE NOCASE,
        main_executable TEXT,
        library_folder_id INTEGER REFERENCES library_folders(id) ON DELETE SET NULL,
        added_at TEXT NOT NULL DEFAULT (datetime('now'))
    );",
];

// FUNCTIONS
// Applies every migration the database has not seen yet, each in its own transaction
fn migrate(connection: &mut Connection) -> rusqlite::Result<()> {
    let applied: usize =
        connection.pragma_query_value(None, "user_version", |row| row.get::<_, i64>(0))? as usize;

    for (index, migration) in MIGRATIONS.iter().enumerate().skip(applied) {
        let transaction = connection.transaction()?;

        transaction.execute_batch(migration)?;
        transaction.pragma_update(None, "user_version", (index + 1) as i64)?;
        transaction.commit()?;
    }

    Ok(())
}

// ENTRY POINT
/// Opens the database, creating it and applying pending migrations when needed.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let mut connection = Connection::open(path)?;

    connection.pragma_update(None, "foreign_keys", true)?; // SQLite leaves foreign keys off by default
    migrate(&mut connection)?;

    Ok(connection)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrates_a_new_database_once() {
        let mut connection = Connection::open_in_memory().unwrap();

        migrate(&mut connection).unwrap();
        migrate(&mut connection).unwrap();

        let version: i64 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap();

        assert_eq!(version, MIGRATIONS.len() as i64);
    }
}
