'use client'

import { useState, useEffect } from 'react'
import { Box, Grid, Card, Button, Heading, Text, Flex } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { FabricSelectorSkeleton } from '@/components/ui/skeleton'

interface FabricSelectorProps {
  onSelectFabric: (fabricPath: string | null) => void
  selectedFabric?: string | null
}

interface FabricOption {
  id: string
  name: string
  path: string
}

export default function FabricSelector({ onSelectFabric, selectedFabric }: FabricSelectorProps) {
  const [fabrics, setFabrics] = useState<FabricOption[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    const fetchFabrics = async () => {
      try {
        // Get list of fabric textures from the textures directory
        const fabricList: FabricOption[] = [
          { id: 'none', name: 'No Fabric', path: '' },
          // Kvadrat fabrics
          {
            id: 'kvadrat-moss-0012',
            name: 'Kvadrat Moss 0012',
            path: '/textures/Kvadrat-Moss-0012-Diffuse-01.jpg',
          },
          // Wood textures
          {
            id: 'oak-european',
            name: 'Oak European Wood',
            path: '/textures/wood-024_oak-european-1_d_03.png',
          },
          // IF fabric series
          { id: 'if000', name: 'IF000 Tile', path: '/textures/IF000_TILE.jpg' },
          { id: 'if011', name: 'IF011 Tile', path: '/textures/IF011_TILE.jpg' },
          { id: 'if019', name: 'IF019 Tile', path: '/textures/IF019_TILE.jpg' },
          { id: 'if020', name: 'IF020 Tile', path: '/textures/IF020_TILE.jpg' },
          { id: 'if027', name: 'IF027 Tile', path: '/textures/IF027_TILE.jpg' },
          { id: 'if033', name: 'IF033 Tile', path: '/textures/IF033_TILE.jpg' },
          { id: 'if058', name: 'IF058 Tile', path: '/textures/IF058_TILE.jpg' },
          { id: 'if059', name: 'IF059 Tile', path: '/textures/IF059_TILE.jpg' },
          { id: 'if084', name: 'IF084 Tile', path: '/textures/IF084_TILE.jpg' },
          { id: 'if101', name: 'IF101 Tile', path: '/textures/IF101_TILE.jpg' },
          { id: 'if111', name: 'IF111 Tile', path: '/textures/IF111_TILE.jpg' },
          { id: 'if112', name: 'IF112 Tile', path: '/textures/IF112_TILE.jpg' },
          { id: 'if116', name: 'IF116 Tile', path: '/textures/IF116_TILE.jpg' },
          { id: 'if141', name: 'IF141 Tile', path: '/textures/IF141_TILE.jpg' },
          { id: 'if142', name: 'IF142 Tile', path: '/textures/IF142_TILE.jpg' },
          { id: 'if147', name: 'IF147 Tile', path: '/textures/IF147_TILE.jpg' },
          { id: 'if149', name: 'IF149 Tile', path: '/textures/IF149_TILE.jpg' },
          { id: 'if231', name: 'IF231 Tile', path: '/textures/IF231_TILE.jpg' },
          { id: 'if241', name: 'IF241 Tile', path: '/textures/IF241_TILE.jpg' },
          { id: 'if250', name: 'IF250 Tile', path: '/textures/IF250_TILE.jpg' },
          { id: 'if252', name: 'IF252 Tile', path: '/textures/IF252_TILE.jpg' },
          { id: 'if272', name: 'IF272 Tile', path: '/textures/IF272_TILE.jpg' },
          { id: 'if276', name: 'IF276 Tile', path: '/textures/IF276_TILE.jpg' },
        ]

        setFabrics(fabricList)
        setLoading(false)
      } catch (error) {
        console.error('Error loading fabrics:', error)
        setLoading(false)
      }
    }

    fetchFabrics()
  }, [mounted])

  const handleSelectFabric = (path: string) => {
    onSelectFabric(path || null)
  }

  if (!mounted) return null

  return (
    <Box
      p="4"
      style={{
        backgroundColor: 'var(--gray-2)',
        borderRadius: 'var(--radius-3)',
        border: '1px solid var(--gray-6)',
      }}
    >
      <Heading size="3" mb="3">
        Fabric Textures
      </Heading>

      {loading ? (
        <FabricSelectorSkeleton count={12} />
      ) : (
        <Box>
          <Grid columns="repeat(auto-fill, minmax(100px, 1fr))" gap="2">
            {fabrics.map(fabric => (
              <Card
                key={fabric.id}
                onClick={() => handleSelectFabric(fabric.path)}
                style={{
                  cursor: 'pointer',
                  border:
                    selectedFabric === fabric.path
                      ? '2px solid var(--accent-9)'
                      : '1px solid var(--gray-6)',
                  overflow: 'hidden',
                  transition: 'all 0.2s ease',
                }}
              >
                <Box
                  style={{
                    width: '100%',
                    height: '80px',
                    backgroundImage: fabric.path
                      ? `url(${fabric.path})`
                      : 'linear-gradient(135deg, #ddd 25%, transparent 25%, transparent 75%, #ddd 75%, #ddd), linear-gradient(135deg, #ddd 25%, transparent 25%, transparent 75%, #ddd 75%, #ddd)',
                    backgroundSize: fabric.path ? 'cover' : '20px 20px',
                    backgroundPosition: '0 0, 10px 10px',
                    backgroundColor: '#f5f5f5',
                  }}
                />
                <Box p="2">
                  <Text
                    size="1"
                    weight="medium"
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {fabric.name}
                  </Text>
                </Box>
              </Card>
            ))}
          </Grid>

          {selectedFabric && selectedFabric !== '' && (
            <Flex justify="center" mt="3">
              <Button color="gray" onClick={() => handleSelectFabric('')}>
                Clear Fabric
              </Button>
            </Flex>
          )}
        </Box>
      )}
    </Box>
  )
}
