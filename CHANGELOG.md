# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Changed

- The SDK `@gladysassistant/integration-sdk` was already at its latest version (0.16.1).
- The template demo devices and the Open-Meteo example were removed.

### Added

- Vera hub support over the local Luup HTTP API: dimmers, switches and plugs (with power and energy), motion, door and window sensors, locks, thermostats, temperature, humidity and light sensors, battery levels, and hub scenes exposed as switches.
- Scene triggers `sensor_tripped` and `lock_changed`, scene actions `run_scene` and `refresh`, and the `hub_status` dashboard widget.
- Connection test button, hub temperature unit (Fahrenheit hubs are converted to Celsius) and refresh interval settings.
- Manifest texts and documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/gboulvin/gladys-vera/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-vera/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-vera/releases/tag/v1.1.0
