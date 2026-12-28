import { FileUp, X } from 'lucide-react'
import type { ChangeEvent, DragEvent } from 'react'
import { useId, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

export const ACCEPTED_FILES = '.pdf,.docx,.md,.txt'
const ALLOWED_EXT_RE = /\.(pdf|docx|md|txt)$/i
const MAX_FILE_BYTES = 10 * 1024 * 1024

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FileDropZone({
  fileName,
  fileSize,
  canClear = false,
  inputId,
  onClear,
  onFile,
  onInvalidChange,
}: {
  /** Currently selected file name, if any (may be the existing source file). */
  fileName: string | null
  fileSize?: number
  canClear?: boolean
  /** Lets a visible `<Label htmlFor>` name the file picker; generated when omitted. */
  inputId?: string
  onClear?: () => void
  onInvalidChange: (invalid: boolean) => void
  onFile: (file: File) => void
}) {
  const { t } = useT()
  const [dragOver, setDragOver] = useState(false)
  const [fileError, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const generatedId = useId()
  const id = inputId ?? generatedId

  function setFileError(message: string | null) {
    setError(message)
    onInvalidChange(!!message)
  }
  function validateAndSelect(candidate: File) {
    if (!candidate.size) {
      setFileError(t('emptyFile'))
      return
    }
    if (!ALLOWED_EXT_RE.test(candidate.name)) {
      setFileError(t('invalidFileType'))
      return
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFileError(t('fileTooLarge'))
      return
    }
    setFileError(null)
    onFile(candidate)
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setDragOver(false)
    const dropped = event.dataTransfer.files[0]
    if (dropped) validateAndSelect(dropped)
  }

  return (
    <div className="space-y-2">
      <button
        id={`${id}-browse`}
        aria-describedby={fileError ? `${id}-error` : undefined}
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-6 text-center text-sm',
          dragOver ? 'border-ring bg-accent' : fileError ? 'border-destructive' : 'border-border',
        )}
      >
        <FileUp className="size-5 text-muted-foreground" aria-hidden="true" />
        <span className="text-muted-foreground">
          {t('dropZone')}{' '}
          <span className="font-medium text-foreground underline underline-offset-4">
            {t('browseFiles')}
          </span>
        </span>
        <span className="text-xs text-muted-foreground">{t('fileTypes')}</span>
        {fileName && (
          <span className="max-w-full wrap-anywhere font-medium">
            {fileName}
            {fileSize !== undefined ? ` (${formatBytes(fileSize)})` : ''}
          </span>
        )}
      </button>
      {(canClear || fileError) && onClear && (
        <button
          type="button"
          onClick={() => {
            setFileError(null)
            if (inputRef.current) inputRef.current.value = ''
            onClear()
          }}
          className="inline-flex min-h-11 items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <X className="size-3.5" aria-hidden="true" />
          {t('clearFile')}
        </button>
      )}
      {fileError && (
        <p className="text-sm text-destructive-text" role="alert" id={`${id}-error`}>
          {fileError}
        </p>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        name="file"
        tabIndex={-1}
        accept={ACCEPTED_FILES}
        className="sr-only"
        aria-label={t('browseFiles')}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const selected = e.target.files?.[0]
          e.target.value = ''
          if (selected) validateAndSelect(selected)
        }}
      />
    </div>
  )
}
