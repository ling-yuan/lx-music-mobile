import { useEffect, useState } from 'react'
import state, { type InitState } from './state'

export const useListeningTime = () => {
  const [value, update] = useState<InitState>({ todayTime: state.todayTime, totalTime: state.totalTime })

  useEffect(() => {
    const handleUpdate = (info: InitState) => {
      update({ ...info })
    }
    global.state_event.on('listeningTimeUpdated', handleUpdate)
    return () => {
      global.state_event.off('listeningTimeUpdated', handleUpdate)
    }
  }, [])

  return value
}
