import React from 'react';

interface ImageFilePickerProps {
  onPick: (files: File[]) => void;
  label: string;
  className: string;
  multiple?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}

/** Any element that opens the image chooser of the device. */
export const ImageFilePicker: React.FC<ImageFilePickerProps> = ({
  onPick,
  label,
  className,
  multiple = false,
  disabled = false,
  children,
}) => (
  <label
    title={label}
    className={`${className} focus-within:ring-2 focus-within:ring-primary ${
      disabled ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
    }`}
  >
    {children}
    <input
      type="file"
      accept="image/*"
      aria-label={label}
      multiple={multiple}
      disabled={disabled}
      className="sr-only"
      onChange={(e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length > 0) onPick(files);
      }}
    />
  </label>
);
