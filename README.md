# the disclosure problem

[![CI](https://github.com/conficked/the-disclosure-problem/actions/workflows/ci.yml/badge.svg)](https://github.com/conficked/the-disclosure-problem/actions/workflows/ci.yml)

**[thedisclosureproblem.com](https://thedisclosureproblem.com)**

A searchable archive of official UAP/UFO records, plus a scoreboard that checks public claims against primary evidence. It holds 16,377 records from war.gov, AARO, the National Archives, Project Blue Book, the CIA, the FBI and a dozen foreign governments. Every record links back to its official source.

![Home page](docs/screenshot.png)

## Stack

- **Data:** Python scripts in `scripts/` build `data/uap.db` (SQLite with FTS5).
- **Site:** [vinext](https://github.com/cloudflare/vinext) (the Next.js App Router API) on Cloudflare Workers. Data lives in D1 and files in R2.
- **Release watch:** a cron Worker in `release-watch/` emails a weekly list of new official releases.

## License

[CC0](LICENSE). U.S. government records are generally public domain. Please credit the originating agencies.
