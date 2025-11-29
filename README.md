# MUI component recreation

*Automatically synced with your [v0.app](https://v0.app) deployments*

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/uqBE4av4R6d)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation](https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/uqBE4av4R6d](https://v0.app/chat/uqBE4av4R6d)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository

## Drag & Snap (Babylon viewer)

The built-in Babylon viewer (`components/babylon-viewer.tsx`) supports furniture-style dragging and snapping of module instances.

- Drag an instance on the canvas by pointer down + move.
- When an instance is moved within the snap threshold of another instance's opposite anchor (left/right/front/back), it will automatically snap into place on pointer up.
- The snapping threshold is derived from the `snapStep` prop (default: 100), or can be treated as grid units by the viewer.

You can add a new instance by sending a signal into the viewer (via the `addSignal` + `addModelId` props) and then drag/snap instances in the scene.
