import React, { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps, TextStyle, ViewStyle } from 'react-native';

// Propiedades de estilo que colocan el campo en la pantalla: van al contenedor
const LAYOUT_KEYS = [
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'minWidth',
  'maxWidth',
  'alignSelf',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'zIndex',
] as const;

/**
 * Igual que TextInput, pero el placeholder es solo visual: los lectores de pantalla no
 * lo leen (en web el atributo `placeholder` se anuncia). El campo se identifica con su
 * `accessibilityLabel`, así que todos los campos deben tenerla.
 */
export const CampoTexto = forwardRef<
  React.ComponentRef<typeof TextInput>,
  TextInputProps
>(function CampoTexto(
  { placeholder, placeholderTextColor, style, value, defaultValue, onChangeText, multiline, ...rest },
  ref
) {
  // Para campos sin `value` controlado se lleva la cuenta de si están vacíos
  const [textoInterno, setTextoInterno] = useState(defaultValue ?? '');
  const vacio = (value ?? textoInterno).length === 0;

  const plano = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const contenedor: ViewStyle = {};
  const campo: TextStyle = {};
  for (const [clave, valor] of Object.entries(plano)) {
    if ((LAYOUT_KEYS as readonly string[]).includes(clave)) {
      (contenedor as any)[clave] = valor;
    } else {
      (campo as any)[clave] = valor;
    }
  }

  // El texto de ayuda se coloca exactamente donde empieza el texto del campo
  const borde = (campo.borderWidth as number) ?? 0;
  const relleno = (lado: 'Left' | 'Right' | 'Top', eje: 'Horizontal' | 'Vertical') =>
    ((campo as any)[`padding${lado}`] ??
      (campo as any)[`padding${eje}`] ??
      campo.padding ??
      0) + ((campo as any)[`border${lado}Width`] ?? borde);

  return (
    <View style={[styles.contenedor, contenedor]}>
      <TextInput
        ref={ref}
        {...rest}
        multiline={multiline}
        value={value}
        defaultValue={defaultValue}
        onChangeText={(texto) => {
          if (value === undefined) setTextoInterno(texto);
          onChangeText?.(texto);
        }}
        // flexGrow: ocupa todo el alto del contenedor si la fila lo estira (junto a un botón)
        style={[styles.campo, campo]}
      />
      {placeholder && vacio ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              justifyContent: multiline ? 'flex-start' : 'center',
              paddingLeft: relleno('Left', 'Horizontal'),
              paddingRight: relleno('Right', 'Horizontal'),
              paddingTop: multiline ? relleno('Top', 'Vertical') : 0,
            },
          ]}
          // Oculto para los lectores de pantalla en web, iOS y Android
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            numberOfLines={multiline ? undefined : 1}
            style={{
              color: (placeholderTextColor as string) ?? '#999999',
              fontSize: campo.fontSize,
              fontFamily: campo.fontFamily,
              lineHeight: campo.lineHeight,
              textAlign: campo.textAlign,
            }}
          >
            {placeholder}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  contenedor: {
    position: 'relative',
  },
  campo: {
    flexGrow: 1,
  },
});
