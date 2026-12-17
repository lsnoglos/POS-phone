pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "NexoPOSFree"
include(":app")

// Explicit opt-in: does not alter the existing POS or demonstration build.
if (providers.gradleProperty("nexoAuthDev").orNull == "true") include(":authdev")
