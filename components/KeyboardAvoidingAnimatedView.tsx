import React from 'react';
import { KeyboardAvoidingView, Platform, ViewStyle } from 'react-native';

interface KeyboardAvoidingAnimatedViewProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export default function KeyboardAvoidingAnimatedView({
  children,
  style,
}: KeyboardAvoidingAnimatedViewProps) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
