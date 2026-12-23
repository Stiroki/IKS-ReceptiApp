import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild
} from '@angular/core';

export interface SelectedFilePreview {
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

@Component({
  selector: 'app-drag-drop-upload',
  standalone: false,
  templateUrl: './drag-drop-upload.html',
  styleUrl: './drag-drop-upload.css'
})
export class DragDropUpload implements OnChanges, OnDestroy {
  @Input() label = 'Prevucite fajlove ovde ili kliknite za izbor';
  @Input() hint = 'Podržani formati: JPG, PNG, WEBP, MP4';
  @Input() accept = 'image/*';
  @Input() multiple = false;
  @Input() disabled = false;
  @Input() existingUrls: string[] = [];

  @Output() filesSelected = new EventEmitter<File[]>();
  @Output() existingUrlRemoved = new EventEmitter<number>();

  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;

  isDragOver = false;
  previews: SelectedFilePreview[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    const existingChange = changes['existingUrls'];
    if (!existingChange || existingChange.firstChange) return;

    const prev = Array.isArray(existingChange.previousValue)
      ? (existingChange.previousValue as string[])
      : [];
    const curr = Array.isArray(existingChange.currentValue)
      ? (existingChange.currentValue as string[])
      : [];

    const hasNewUrl = curr.some((url) => !prev.includes(url));
    if (hasNewUrl && this.previews.length > 0) {
      this.clearPreviews();
    }
  }

  ngOnDestroy(): void {
    this.revokeAllPreviews();
  }

  openFilePicker(): void {
    if (this.disabled) return;
    this.fileInputRef?.nativeElement.click();
  }

  onDropZoneKeyDown(event: KeyboardEvent): void {
    if (this.disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openFilePicker();
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.disabled) {
      this.isDragOver = true;
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;

    if (this.disabled) return;
    const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
    this.processFiles(droppedFiles);
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const chosenFiles = Array.from(input.files ?? []);
    this.processFiles(chosenFiles);
    input.value = '';
  }

  removePreview(index: number): void {
    if (this.disabled) return;
    const target = this.previews[index];
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    this.previews = this.previews.filter((_, idx) => idx !== index);
  }

  removeExistingUrl(index: number): void {
    if (this.disabled) return;
    this.existingUrlRemoved.emit(index);
  }

  clearPreviews(): void {
    this.revokeAllPreviews();
    this.previews = [];
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  isVideoUrl(url: string): boolean {
    return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
  }

  private processFiles(rawFiles: File[]): void {
    const filtered = rawFiles.filter((file) => this.matchesAccept(file));
    if (filtered.length === 0) return;

    const filesToUse = this.multiple ? filtered : [filtered[0]];

    if (!this.multiple) {
      this.revokeAllPreviews();
      this.previews = [];
    }

    const addedPreviews: SelectedFilePreview[] = filesToUse.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo: file.type.startsWith('video/')
    }));

    this.previews = this.multiple ? [...this.previews, ...addedPreviews] : addedPreviews;
    this.filesSelected.emit(filesToUse);
  }

  private matchesAccept(file: File): boolean {
    if (!this.accept || this.accept === '*/*') return true;
    const acceptedTypes = this.accept.split(',').map((t) => t.trim().toLowerCase());
    return acceptedTypes.some((type) => {
      if (type.endsWith('/*')) {
        const prefix = type.slice(0, -1);
        return file.type.toLowerCase().startsWith(prefix);
      }
      if (type.startsWith('.')) {
        return file.name.toLowerCase().endsWith(type);
      }
      return file.type.toLowerCase() === type;
    });
  }

  private revokeAllPreviews(): void {
    for (const item of this.previews) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }
}

export { DragDropUpload as DragDropUploadComponent };
