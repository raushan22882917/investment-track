import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { SMTPClient } from "https://deno.land/x/smtp@v0.7.0/mod.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { to, from, subject, message, userEmail } = await req.json()

    if (!to || !from || !subject || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get SMTP configuration from environment variables
    const smtpHost = Deno.env.get('SMTP_HOST') || 'smtp.gmail.com'
    const smtpPort = parseInt(Deno.env.get('SMTP_PORT') || '587')
    const smtpUsername = Deno.env.get('SMTP_USERNAME')
    const smtpPassword = Deno.env.get('SMTP_PASSWORD')
    const smtpFromEmail = Deno.env.get('SMTP_FROM_EMAIL') || from

    if (!smtpUsername || !smtpPassword) {
      return new Response(
        JSON.stringify({ error: 'SMTP configuration not found' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const client = new SMTPClient({
      connection: {
        hostname: smtpHost,
        port: smtpPort,
        tls: true,
        auth: {
          username: smtpUsername,
          password: smtpPassword,
        },
      },
    })

    await client.send({
      from: smtpFromEmail,
      to: to,
      subject: subject,
      content: `
        <h2>Support Request</h2>
        <p><strong>From:</strong> ${userEmail}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <hr>
        <p><strong>Message:</strong></p>
        <p>${message}</p>
        <hr>
        <p><small>Sent from Investment Tracker App</small></p>
      `,
      html: true,
    })

    await client.close()

    // Send confirmation email to user
    try {
      await client.send({
        from: smtpFromEmail,
        to: userEmail,
        subject: 'Support Request Received',
        content: `
          <h2>Thank you for contacting us!</h2>
          <p>We have received your support request and will get back to you within 24 hours.</p>
          <p><strong>Your message:</strong></p>
          <p>${message}</p>
          <p>Best regards,<br>Investment Tracker Support Team</p>
        `,
        html: true,
      })
    } catch (confirmError) {
      console.error('Failed to send confirmation email:', confirmError)
      // Don't fail the request if confirmation email fails
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Support email sent successfully' }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  } catch (error) {
    console.error('Error sending support email:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to send support email' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
