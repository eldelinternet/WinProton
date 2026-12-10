//! Prints the scan report of a folder or executable as JSON, for testing the scanner without the interface.

use std::env; // Reading the path given on the command line
use std::path::Path; // Turning the argument into a filesystem path

use winproton_lib::scanner; // The scanner under test

// ENTRY POINT
fn main() {
    let Some(path) = env::args().nth(1) else {
        eprintln!("Usage: cargo run --example scan -- <folder or .exe>");
        std::process::exit(2);
    };

    match scanner::scan_path(Path::new(&path)) {
        Ok(report) => println!(
            "{}",
            serde_json::to_string_pretty(&report)
                .expect("the report only holds serializable values")
        ),
        Err(error) => {
            eprintln!("{error:?}");
            std::process::exit(1);
        }
    }
}
