import type * as React from 'react'

type MdElement = React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
  [attr: string]: unknown
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'md-filled-button': MdElement
      'md-outlined-button': MdElement
      'md-text-button': MdElement
      'md-filled-tonal-button': MdElement
      'md-icon-button': MdElement
      'md-filled-icon-button': MdElement
      'md-outlined-icon-button': MdElement
      'md-filter-chip': MdElement
      'md-outlined-text-field': MdElement
      'md-filled-text-field': MdElement
      'md-switch': MdElement
    }
  }
}

export {}
