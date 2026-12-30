'use client'
import React from 'react'
import NodeData from './previewscrn'
import { ddd } from './code'

const page = () => {
  return (
    <div className='flex h-screen w-screen gap-5 overflow-hidden bg-slate-100 p-5'>
      <div className='flex h-full w-[100%] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm'>
        <div className='min-h-0 flex-1 overflow-auto p-5'>
          <NodeData previewCode={ddd} />
        </div>
      </div>
    </div>
  )
}

export default page
