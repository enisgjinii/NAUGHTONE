"use client"

import { AppBar, Toolbar, Box, Drawer, Typography, IconButton, Button } from "@mui/material"
import { PhotoCamera, GridView, Delete, Settings, ChevronRight } from "@mui/icons-material"
import ProductCatalog from "@/components/product-catalog"

const DRAWER_WIDTH = 80

export default function Page() {
  return (
    <Box sx={{ display: "flex" }}>
      {/* Left Sidebar Navigation */}
      <Drawer
        variant="permanent"
        anchor="left"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            backgroundColor: "#1a1a1a",
            borderRight: "1px solid #333",
          },
        }}
      >
        <Toolbar />
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            p: 1,
            mt: 2,
          }}
        >
          <IconButton
            sx={{
              color: "#fff",
              backgroundColor: "rgba(255,255,255,0.1)",
              "&:hover": { backgroundColor: "rgba(255,255,255,0.2)" },
            }}
          >
            <PhotoCamera />
          </IconButton>
          <IconButton
            sx={{
              color: "#fff",
              backgroundColor: "rgba(255,255,255,0.1)",
              "&:hover": { backgroundColor: "rgba(255,255,255,0.2)" },
            }}
          >
            <GridView />
          </IconButton>
          <IconButton
            sx={{
              color: "#fff",
              backgroundColor: "rgba(255,255,255,0.1)",
              "&:hover": { backgroundColor: "rgba(255,255,255,0.2)" },
            }}
          >
            <Delete />
          </IconButton>
        </Box>
      </Drawer>

      {/* Main Content */}
      <Box sx={{ flexGrow: 1 }}>
        {/* Top AppBar */}
        <AppBar
          position="static"
          sx={{
            backgroundColor: "#fff",
            borderBottom: "1px solid #e0e0e0",
            boxShadow: "none",
            ml: `${DRAWER_WIDTH}px`,
          }}
        >
          <Toolbar sx={{ justifyContent: "space-between" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography
                sx={{
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#000",
                }}
              >
                O/I
              </Typography>
              <Typography
                sx={{
                  fontSize: "14px",
                  color: "#666",
                }}
              >
                NaughtOne
              </Typography>
            </Box>

            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
              <Button
                variant="contained"
                sx={{
                  backgroundColor: "#000",
                  color: "#fff",
                  textTransform: "uppercase",
                  fontSize: "11px",
                  fontWeight: 600,
                  px: 2,
                }}
              >
                Design
              </Button>
              <Button
                variant="outlined"
                sx={{
                  color: "#000",
                  borderColor: "#ddd",
                  textTransform: "uppercase",
                  fontSize: "11px",
                }}
              >
                Summary
              </Button>
              <Button
                variant="outlined"
                sx={{
                  color: "#000",
                  borderColor: "#ddd",
                  textTransform: "uppercase",
                  fontSize: "11px",
                  display: "flex",
                  gap: 0.5,
                }}
              >
                Next Step
                <ChevronRight sx={{ fontSize: "16px" }} />
              </Button>
              <IconButton size="small">
                <Settings sx={{ color: "#000" }} />
              </IconButton>
            </Box>
          </Toolbar>
        </AppBar>

        {/* Main Content Area */}
        <Box
          sx={{
            display: "flex",
            ml: `${DRAWER_WIDTH}px`,
            height: "calc(100vh - 64px)",
          }}
        >
          {/* Canvas Area */}
          <Box
            sx={{
              flexGrow: 1,
              backgroundColor: "#f5f5f5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Box
              sx={{
                textAlign: "center",
                color: "#999",
              }}
            >
              <GridView sx={{ fontSize: 60, opacity: 0.2, mb: 2 }} />
              <Typography>Select a design to edit</Typography>
            </Box>
          </Box>

          {/* Right Panel - Product Catalog */}
          <ProductCatalog />
        </Box>
      </Box>
    </Box>
  )
}
