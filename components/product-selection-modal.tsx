'use client'

import React from 'react'
import { Box, Text, Flex, Button } from '@radix-ui/themes'
import { motion, AnimatePresence } from 'framer-motion'

interface ProductSelectionModalProps {
    open: boolean
    onSelect: (productLine: 'product1' | 'product2') => void
}

export default function ProductSelectionModal({ open, onSelect }: ProductSelectionModalProps) {
    if (!open) return null

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.6)',
                    backdropFilter: 'blur(8px)',
                    zIndex: 100, // High z-index to sit on top of everything
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '20px',
                }}
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    style={{
                        backgroundColor: 'white',
                        borderRadius: '24px',
                        padding: '40px',
                        width: '100%',
                        maxWidth: '600px',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
                    }}
                >
                    <Flex direction="column" align="center" gap="6">
                        <Box style={{ marginBottom: '10px', textAlign: 'center' }}>
                            <img
                                src="/Furniture Configurator Dots (1).png"
                                alt="Logo"
                                style={{ height: '60px', marginBottom: '20px' }}
                            />
                            <Text size="8" weight="bold" align="center" style={{ display: 'block', marginBottom: '8px' }}>
                                Welcome
                            </Text>
                            <Text size="3" color="gray" align="center">
                                Please select a product line to begin configuring
                            </Text>
                        </Box>

                        <Flex gap="4" style={{ width: '100%' }}>
                            <Button
                                size="4"
                                variant="outline"
                                style={{
                                    flex: 1,
                                    height: '160px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                    border: '2px solid #e5e5e5',
                                    borderRadius: '16px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                }}
                                onClick={() => onSelect('product1')}
                                onMouseEnter={e => {
                                    e.currentTarget.style.borderColor = 'black'
                                    e.currentTarget.style.transform = 'translateY(-4px)'
                                    e.currentTarget.style.backgroundColor = '#fafafa'
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.borderColor = '#e5e5e5'
                                    e.currentTarget.style.transform = 'translateY(0)'
                                    e.currentTarget.style.backgroundColor = 'transparent'
                                }}
                            >
                                <Box
                                    style={{
                                        width: '60px',
                                        height: '60px',
                                        borderRadius: '50%',
                                        background: '#f0f0f0',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '24px'
                                    }}
                                >
                                    🛋️
                                </Box>
                                <Flex direction="column" align="center">
                                    <Text weight="bold" size="4">Product 1</Text>
                                    <Text size="2" color="gray">Standard Collection</Text>
                                </Flex>
                            </Button>

                            <Button
                                size="4"
                                variant="outline"
                                style={{
                                    flex: 1,
                                    height: '160px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '12px',
                                    border: '2px solid #e5e5e5',
                                    borderRadius: '16px',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                }}
                                onClick={() => onSelect('product2')}
                                onMouseEnter={e => {
                                    e.currentTarget.style.borderColor = 'black'
                                    e.currentTarget.style.transform = 'translateY(-4px)'
                                    e.currentTarget.style.backgroundColor = '#fafafa'
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.borderColor = '#e5e5e5'
                                    e.currentTarget.style.transform = 'translateY(0)'
                                    e.currentTarget.style.backgroundColor = 'transparent'
                                }}
                            >
                                <Box
                                    style={{
                                        width: '60px',
                                        height: '60px',
                                        borderRadius: '50%',
                                        background: '#f0f0f0',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '24px'
                                    }}
                                >
                                    ✨
                                </Box>
                                <Flex direction="column" align="center">
                                    <Text weight="bold" size="4">Product 2</Text>
                                    <Text size="2" color="gray">New Collection (Coming Soon)</Text>
                                </Flex>
                            </Button>
                        </Flex>
                    </Flex>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    )
}
