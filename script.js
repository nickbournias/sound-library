
// DOM elements

const audio = document.getElementById("audio");
const trackList = document.getElementById("track-list");
const player = document.getElementById("player");
const currentTrackLabel = document.getElementById("current-track");
const playPause = document.getElementById("play-pause");
const currentTime = document.getElementById("current-time");
const duration = document.getElementById("duration");
const progress = document.getElementById("progress");
const loop = document.getElementById("loop");
const volume = document.getElementById("volume");
const filters = document.querySelectorAll(".filter");

// Application state

let tracks = [];
let activeCategory = "all";
let activeTrack = null;

audio.volume = Number(volume.value);

// Load track catalog

async function loadTracks() {
    try {
        const response = await fetch("./tracks.json");

        if (!response.ok) {
            throw new Error("Unable to load track catalog");
        }

        tracks = await response.json();
        renderTracks();

    } catch (error) {
        console.error(error);
        trackList.textContent = "Unable to load the sound library.";
    }
}

// Render track library

function renderTracks() {
    trackList.replaceChildren();

    const visibleTracks = tracks.filter(track =>
        activeCategory === "all" ||
        track.category === activeCategory
    );

    if (visibleTracks.length === 0) {
        trackList.textContent = "No sounds in this category yet.";
        return;
    }

    visibleTracks.forEach(track => {
        const row = document.createElement("div");
        row.className = "track";
        row.dataset.id = track.id;

        const playButton = document.createElement("button");
        playButton.className = "track-play";
        playButton.textContent = "▶";
        playButton.setAttribute("aria-label", `Play ${track.title}`);

        playButton.addEventListener("click", () => {
            selectTrack(track);
        });

        const info = document.createElement("div");
        info.className = "track-info";

        const title = document.createElement("div");
        title.className = "track-title";
        title.textContent = track.title;

        const category = document.createElement("div");
        category.className = "track-category";
        category.textContent =
            `${track.genre} · ${capitalize(track.category)}`;

        info.append(title, category);

        const waveform = createWaveform(track.id);

        const trackDuration = document.createElement("div");
        trackDuration.className = "track-duration";
        trackDuration.textContent = "—";

        const metadata = new Audio();
        metadata.preload = "metadata";

        metadata.addEventListener("loadedmetadata", () => {
            trackDuration.textContent = formatTime(metadata.duration);
        });

        metadata.src = track.src;

        row.append(playButton, info, waveform, trackDuration);
        trackList.appendChild(row);
    });

    updatePlaybackUI();
}

// Generate decorative waveform

function createWaveform(id) {
    const waveform = document.createElement("div");
    waveform.className = "waveform";
    waveform.setAttribute("aria-hidden", "true");

    const seed = [...id].reduce(
        (sum, character) => sum + character.charCodeAt(0),
        0
    );

    for (let i = 0; i < 36; i++) {
        const bar = document.createElement("span");

        const height =
            5 + Math.abs(Math.sin(i * 0.73 + seed)) * 28;

        bar.style.height = `${height}px`;

        waveform.appendChild(bar);
    }

    return waveform;
}

// Category filtering

filters.forEach(filter => {
    filter.setAttribute(
        "aria-pressed",
        String(filter.dataset.category === activeCategory)
    );

    filter.addEventListener("click", () => {
        activeCategory = filter.dataset.category;

        filters.forEach(button => {
            const selected = button === filter;

            button.classList.toggle("active", selected);
            button.setAttribute("aria-pressed", String(selected));
        });

        renderTracks();
    });
});

// Select and play a track

function selectTrack(track) {
    if (activeTrack?.id === track.id) {
        togglePlayback();
        return;
    }

    activeTrack = track;

    audio.src = track.src;

    currentTrackLabel.textContent = track.title;
    currentTime.textContent = "0:00";
    duration.textContent = track.duration;
    progress.value = 0;

    player.hidden = false;

    startPlayback();
    updatePlaybackUI();
}

// Playback controls

async function startPlayback() {
    const requestedTrack = activeTrack;

    try {
        await audio.play();
    } catch (error) {
        if (error.name === "AbortError" ||
            activeTrack !== requestedTrack) {
            return;
        }

        console.error("Playback failed:", error);
        currentTrackLabel.textContent =
            `${activeTrack.title} — audio unavailable`;

        updatePlaybackUI();
    }
}

function togglePlayback() {
    if (!activeTrack) return;

    if (audio.paused) {
        currentTrackLabel.textContent = activeTrack.title;
        startPlayback();
    } else {
        audio.pause();
    }
}

playPause.addEventListener("click", togglePlayback);

// Synchronize playback interface

function updatePlaybackUI() {
    const isPlaying = !audio.paused && !audio.ended;

    playPause.textContent = isPlaying ? "❚❚" : "▶";
    playPause.setAttribute(
        "aria-label",
        isPlaying ? "Pause" : "Play"
    );

    document.querySelectorAll(".track").forEach(row => {
        const isActive = row.dataset.id === activeTrack?.id;
        const playing = isActive && isPlaying;

        row.classList.toggle("playing", playing);

        const button = row.querySelector(".track-play");
        const title = row.querySelector(".track-title").textContent;

        button.textContent = playing ? "❚❚" : "▶";
        button.setAttribute(
            "aria-label",
            `${playing ? "Pause" : "Play"} ${title}`
        );
    });
}

// Audio event listeners

audio.addEventListener("play", updatePlaybackUI);
audio.addEventListener("pause", updatePlaybackUI);
audio.addEventListener("ended", updatePlaybackUI);

audio.addEventListener("loadedmetadata", () => {
    duration.textContent = formatTime(audio.duration);
});

audio.addEventListener("timeupdate", () => {
    currentTime.textContent = formatTime(audio.currentTime);

    if (Number.isFinite(audio.duration) && audio.duration > 0) {
        progress.value =
            (audio.currentTime / audio.duration) * 100;
    }
});

audio.addEventListener("error", () => {
    if (activeTrack) {
        currentTrackLabel.textContent =
            `${activeTrack.title} — audio unavailable`;
    }

    updatePlaybackUI();
});

// Seek control

progress.addEventListener("input", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime =
            (Number(progress.value) / 100) * audio.duration;
    }
});

// Loop control

loop.addEventListener("click", () => {
    audio.loop = !audio.loop;

    loop.classList.toggle("active", audio.loop);
    loop.setAttribute("aria-pressed", String(audio.loop));
});

// Volume control

volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
});

// Utility functions

function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

// Initialize application

loadTracks();
