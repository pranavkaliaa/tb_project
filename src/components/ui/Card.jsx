import React from 'react'
import classNames from 'classnames'
import { twMerge } from "tailwind-merge"

const Card = React.forwardRef(({className, children}, ref) => {
    const compClass = classNames({
        "bg-[#321236] dark:bg-slate-950 rounded-md border border-[#F75384] dark:border-[#F75384]":true
    })
  return (
    <div ref={ref} className={twMerge(compClass, className)}>{children}</div>
  )
})

export default Card