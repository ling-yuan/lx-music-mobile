import BackgroundTimer from 'react-native-background-timer'
import { getData, saveData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'
import { dateFormat, throttle } from '@/utils/common'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import listeningTimeActions from '@/store/listeningTime/action'

interface ListeningTimeInfo {
  date: string
  todayTime: number
  totalTime: number
}

const enableSettingKey = 'player.isEnableListeningTime'
const storageKey = storageDataPrefix.listeningTime

const info: ListeningTimeInfo = {
  date: '',
  todayTime: 0,
  totalTime: 0,
}

let timer: number | null = null
let lastTickTime = 0

const getTodayDate = () => dateFormat(Date.now(), 'Y-M-D')

const emitUpdate = () => {
  listeningTimeActions.setListeningTime(info.todayTime, info.totalTime)
}

const saveThrottle = throttle(() => {
  void saveData(storageKey, info)
}, 5000)

const checkDayChanged = () => {
  const today = getTodayDate()
  if (info.date == today) return
  info.date = today
  info.todayTime = 0
}

const tick = () => {
  const now = Date.now()
  const diff = Math.floor((now - lastTickTime) / 1000)
  if (diff <= 0) return
  lastTickTime += diff * 1000
  checkDayChanged()
  info.todayTime += diff
  info.totalTime += diff
  emitUpdate()
  saveThrottle()
}

const stopTimer = () => {
  if (timer == null) return
  BackgroundTimer.clearInterval(timer)
  timer = null
}

const startTimer = () => {
  if (timer != null) return
  lastTickTime = Date.now()
  timer = BackgroundTimer.setInterval(tick, 1000)
}

const handlePlay = () => {
  if (!settingState.setting[enableSettingKey]) return
  startTimer()
}

const handlePause = () => {
  if (timer == null) return
  stopTimer()
  void saveData(storageKey, info)
}

const handleConfigUpdated: typeof global.state_event.configUpdated = (keys) => {
  if (!keys.includes(enableSettingKey)) return
  if (settingState.setting[enableSettingKey]) {
    if (playerState.isPlay) startTimer()
  } else handlePause()
}

export default async() => {
  const saved = await getData<Partial<ListeningTimeInfo>>(storageKey)
  if (saved) {
    info.date = saved.date ?? getTodayDate()
    info.todayTime = saved.todayTime ?? 0
    info.totalTime = saved.totalTime ?? 0
  } else {
    info.date = getTodayDate()
  }
  checkDayChanged()
  emitUpdate()

  global.app_event.on('play', handlePlay)
  global.app_event.on('pause', handlePause)
  global.app_event.on('stop', handlePause)
  global.app_event.on('error', handlePause)
  global.state_event.on('configUpdated', handleConfigUpdated)

  if (settingState.setting[enableSettingKey] && playerState.isPlay) startTimer()
}
