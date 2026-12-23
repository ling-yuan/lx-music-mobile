// 修补依赖源码以使构建的依赖恢复正常工作

const fs = require('node:fs')
const path = require('node:path')

const rootPath = path.join(__dirname, './')

const trackPlayerDir = path.join(rootPath, 'node_modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service')

const patchs = [
  // 将歌词写入小米背屏可识别的 MediaMetadata 键（背屏读取 DISPLAY_DESCRIPTION，回退 LYRIC）
  [
    path.join(trackPlayerDir, 'models/TrackMetadata.java'),
    `        if (lyric != null) {
            builder.putString("android.media.metadata.LYRICS", lyric);
        }`,
    `        if (lyric != null) {
            builder.putString("android.media.metadata.LYRIC", lyric);
            builder.putString("android.media.metadata.DISPLAY_DESCRIPTION", lyric);
        }`,
  ],
  [
    path.join(trackPlayerDir, 'metadata/MetadataManager.java'),
    `      if (data.containsKey("lyric")) {
        prevMetadata.putString("android.media.metadata.LYRICS", data.getString("lyric"));
      }`,
    `      if (data.containsKey("lyric")) {
        String lyric = data.getString("lyric");
        prevMetadata.putString("android.media.metadata.LYRIC", lyric);
        prevMetadata.putString("android.media.metadata.DISPLAY_DESCRIPTION", lyric);
      }`,
  ],
  // 播放中定时刷新 MediaSession 的 PlaybackState 位置（原实现只在状态/元数据变化时写入，
  // 且逐行歌词事件比行开始时间早约 150ms，导致小米背屏等只读快照位置的应用始终落在上一行）
  [
    path.join(trackPlayerDir, 'metadata/MetadataManager.java'),
    `    private Bitmap prevArtResource = null;`,
    `    private Bitmap prevArtResource = null;

    private static final long PLAYBACK_STATE_REFRESH_INTERVAL = 500;
    private final android.os.Handler playbackStateHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean playbackStateRefreshing = false;
    private final Runnable playbackStateRefresher = new Runnable() {
        @Override
        public void run() {
            if (!playbackStateRefreshing) return;

            ExoPlayback playback = manager.getPlayback();
            if (playback == null || !Utils.isPlaying(playback.getState())) {
                playbackStateRefreshing = false;
                return;
            }

            setPlaybackState(playback);
            playbackStateHandler.postDelayed(this, PLAYBACK_STATE_REFRESH_INTERVAL);
        }
    };`,
  ],
  [
    path.join(trackPlayerDir, 'metadata/MetadataManager.java'),
    `    private void updatePlaybackState(ExoPlayback playback) {
        // Updates the media session state
        PlaybackStateCompat.Builder pb = new PlaybackStateCompat.Builder();
        pb.setActions(actions);
        pb.setState(playback.getState(), playback.getPosition(), playback.getRate());
        pb.setBufferedPosition(playback.getBufferedPosition());

        session.setPlaybackState(pb.build());
    }`,
    `    private void updatePlaybackState(ExoPlayback playback) {
        // Updates the media session state
        setPlaybackState(playback);

        boolean playing = playback != null && Utils.isPlaying(playback.getState());
        if (playing) {
            if (!playbackStateRefreshing) {
                playbackStateRefreshing = true;
                playbackStateHandler.postDelayed(playbackStateRefresher, PLAYBACK_STATE_REFRESH_INTERVAL);
            }
        } else if (playbackStateRefreshing) {
            playbackStateRefreshing = false;
            playbackStateHandler.removeCallbacks(playbackStateRefresher);
        }
    }

    private void setPlaybackState(ExoPlayback playback) {
        PlaybackStateCompat.Builder pb = new PlaybackStateCompat.Builder();
        pb.setActions(actions);
        pb.setState(playback.getState(), playback.getPosition(), playback.getRate());
        pb.setBufferedPosition(playback.getBufferedPosition());

        session.setPlaybackState(pb.build());
    }`,
  ],
  [
    path.join(trackPlayerDir, 'metadata/MetadataManager.java'),
    `    public void destroy() {
        service.stopForeground(true);

        session.setActive(false);
        session.release();
    }`,
    `    public void destroy() {
        service.stopForeground(true);

        playbackStateRefreshing = false;
        playbackStateHandler.removeCallbacks(playbackStateRefresher);

        session.setActive(false);
        session.release();
    }`,
  ],
]

;(async() => {
  let failed = false
  for (const [filePath, fromStr, toStr] of patchs) {
    console.log(`Patching ${filePath.replace(rootPath, '')}`)
    try {
      const file = (await fs.promises.readFile(filePath)).toString()
      if (file.includes(toStr)) {
        console.log('  Already patched, skip.')
        continue
      }
      if (!file.includes(fromStr)) {
        throw new Error('Patch target not found')
      }
      await fs.promises.writeFile(filePath, file.replace(fromStr, toStr))
    } catch (err) {
      failed = true
      console.error(`Patch ${filePath.replace(rootPath, '')} failed: ${err.message}`)
    }
  }
  if (failed) {
    console.error('\nDependencies patch failed.\n')
    process.exitCode = 1
    return
  }
  console.log('\nDependencies patch finished.\n')
})()

