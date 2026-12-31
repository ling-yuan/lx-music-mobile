import state from './state'


export default {
  setListeningTime(todayTime: number, totalTime: number) {
    state.todayTime = todayTime
    state.totalTime = totalTime
    global.state_event.listeningTimeUpdated({ todayTime, totalTime })
  },
}
