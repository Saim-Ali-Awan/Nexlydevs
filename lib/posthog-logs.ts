import { after } from 'next/server'
import { SeverityNumber, type AnyValueMap } from '@opentelemetry/api-logs'
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'

// Dedicated logger for PostHog Logs. Only lines emitted through
// emitPostHogLog() are exported; the app's existing console/loggers are untouched.
// Server-only: import this from route handlers or server code, never from client components.

let loggerProvider: LoggerProvider | null = null
let hasWarnedMissingConfig = false

function getLoggerProvider(): LoggerProvider | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim()
  if (!token || !host) {
    if (!hasWarnedMissingConfig && process.env.NODE_ENV !== 'production') {
      hasWarnedMissingConfig = true
      const missing = !token ? 'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN' : 'NEXT_PUBLIC_POSTHOG_HOST'
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
      )
    }
    return null
  }

  if (!loggerProvider) {
    loggerProvider = new LoggerProvider({
      resource: resourceFromAttributes({ 'service.name': 'saas-nextjs-app' }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host.replace(/\/+$/, '')}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }),
        }),
      ],
    })
  }
  return loggerProvider
}

type PostHogLogLevel = 'info' | 'warn' | 'error'

const SEVERITY: Record<PostHogLogLevel, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
}

/**
 * Emit one purpose-written log line to PostHog Logs. Never throws and never
 * waits on delivery: the flush is scheduled to run after the response is sent.
 * Do not pass secrets, request bodies, or user data in `attributes`.
 */
export function emitPostHogLog(level: PostHogLogLevel, body: string, attributes?: AnyValueMap): void {
  try {
    const provider = getLoggerProvider()
    if (!provider) return

    provider.getLogger('saas-nextjs-app').emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes,
    })

    // Route handlers can finish before the batch processor sends; flush after the response.
    try {
      after(async () => {
        await provider.forceFlush().catch(() => {})
      })
    } catch {
      // Not inside a request scope; the batch processor will send on its own timer.
    }
  } catch {
    // Logging must never break the app's own work.
  }
}
