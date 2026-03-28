import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { AlertCircle, CheckCircle2, Info, XCircle, HelpCircle } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';

export type AlertType = 'success' | 'error' | 'info' | 'warning' | 'confirm';

interface CustomAlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: AlertType;
  buttons?: CustomAlertButton[];
  onClose: () => void;
}

export default function CustomAlert({
  visible,
  title,
  message,
  type = 'info',
  buttons,
  onClose,
}: CustomAlertProps) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [visible]);

  if (!visible) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle2 size={32} color={theme.colors.success} strokeWidth={2.5} />;
      case 'error':
        return <XCircle size={32} color={theme.colors.error} strokeWidth={2.5} />;
      case 'warning':
        return <AlertCircle size={32} color={theme.colors.calories} strokeWidth={2.5} />;
      case 'confirm':
        return <HelpCircle size={32} color={theme.colors.primary} strokeWidth={2.5} />;
      default:
        return <Info size={32} color={theme.colors.secondary} strokeWidth={2.5} />;
    }
  };

  const defaultButtons: CustomAlertButton[] = [
    { text: 'OK', onPress: onClose }
  ];

  const activeButtons = buttons && buttons.length > 0 ? buttons : defaultButtons;

  return (
    <Modal transparent visible={visible} animationType="none">
      <View style={styles.overlay}>
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
        <View style={styles.container}>
          <View style={styles.content}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.surfaceElevated }]}>
              {getIcon()}
            </View>
            
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>
            
            <View style={[
              styles.buttonRow,
              activeButtons.length > 2 && styles.buttonColumn
            ]}>
              {activeButtons.map((btn, idx) => {
                const isDestructive = btn.style === 'destructive';
                const isCancel = btn.style === 'cancel';
                
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.button,
                      isDestructive && styles.buttonDestructive,
                      isCancel && styles.buttonCancel,
                      activeButtons.length > 2 && { width: '100%', marginBottom: 8 }
                    ]}
                    onPress={() => {
                      if (btn.onPress) btn.onPress();
                      onClose();
                    }}
                  >
                    <Text style={[
                      styles.buttonText,
                      isDestructive && styles.buttonTextDestructive,
                      isCancel && styles.buttonTextCancel
                    ]}>
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: theme.spacing.xl,
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
    },
    container: {
      width: '100%',
      maxWidth: 340,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 10,
    },
    content: {
      padding: theme.spacing.l,
      alignItems: 'center',
    },
    iconContainer: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.m,
    },
    title: {
      fontSize: theme.fontSize.l,
      fontWeight: '800',
      color: theme.colors.text,
      textAlign: 'center',
      marginBottom: theme.spacing.s,
    },
    message: {
      fontSize: theme.fontSize.m,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: theme.spacing.xl,
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 12,
      width: '100%',
    },
    buttonColumn: {
      flexDirection: 'column',
    },
    button: {
      flex: 1,
      backgroundColor: theme.colors.surfaceSelected,
      paddingVertical: 14,
      borderRadius: theme.borderRadius.l,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    buttonCancel: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    buttonDestructive: {
      backgroundColor: theme.colors.error + '22',
      borderColor: theme.colors.error + '44',
    },
    buttonText: {
      fontSize: theme.fontSize.m,
      fontWeight: '700',
      color: theme.colors.primary,
    },
    buttonTextCancel: {
      color: theme.colors.textMuted,
    },
    buttonTextDestructive: {
      color: theme.colors.error,
    },
  });
}
