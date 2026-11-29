'use client'

import * as React from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const EASE = [0.16, 1, 0.3, 1] as const
const T_WORDMARK = 1.0
const T_HOLD = 250

export default function Loading() {
  const reduce = useReducedMotion()
  const [progress, setProgress] = React.useState(0)
  
  // Determine if this is the initial hard load
  const [isInitialLoad, setIsInitialLoad] = React.useState(false)

  React.useEffect(() => {
    // Check if we've already shown the splash screen in this browser session
    const hasShown = sessionStorage.getItem('nexly-initial-load')
    
    if (!hasShown) {
      setIsInitialLoad(true)
      document.documentElement.classList.add('is-loading')

      // Simulate progress over ~1.2 seconds
      const duration = 1200
      const interval = 30
      let elapsed = 0

      const timer = setInterval(() => {
        elapsed += interval
        const newProgress = Math.min(100, Math.floor((elapsed / duration) * 100))
        setProgress(newProgress)

        if (elapsed >= duration) {
          clearInterval(timer)
          
          setTimeout(() => {
            // Mark as shown so it never shows again during route changes
            sessionStorage.setItem('nexly-initial-load', 'true')
            setIsInitialLoad(false)
            document.documentElement.classList.remove('is-loading')
          }, T_HOLD)
        }
      }, interval)

      return () => clearInterval(timer)
    }
  }, [])

  // If it's a client-side navigation (like clicking a link), do not show the massive splash screen.
  // Returning null keeps the UI snappy.
  if (!isInitialLoad) return null

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-background text-foreground">
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: T_WORDMARK, ease: EASE }}
          className="select-none text-[clamp(3rem,11vw,10rem)] font-medium lowercase leading-none tracking-tighter"
        >
          nexlydevs
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute left-6 top-6 sm:left-14 sm:top-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {/* Solid numbers, no loading text */}
        <span className="font-mono text-sm font-medium tabular-nums tracking-tight text-foreground">
          {progress}%
        </span>
      </motion.div>
    </div>
  )
}